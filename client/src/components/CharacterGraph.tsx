import { useEffect, useRef, useCallback } from 'react'
import * as d3 from 'd3'
import { GraphData } from '../types'

interface CharacterGraphProps {
  data: GraphData
  onNodeClick: (characterName: string) => void
  selectedCharacter?: string | null
}

interface NodeData extends d3.SimulationNodeDatum {
  id: string
  name: string
  role: string
  importance: number
  connectionCount: number
}

interface LinkData extends d3.SimulationLinkDatum<NodeData> {
  source: string | NodeData
  target: string | NodeData
  type: string
  strength: number
}

function CharacterGraph({ data, onNodeClick, selectedCharacter }: CharacterGraphProps) {
  const svgRef = useRef<SVGSVGElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const tooltipRef = useRef<HTMLDivElement | null>(null)

  const calculateImportance = useCallback((characterName: string, relations: typeof data.relations) => {
    return relations.filter(r => r.from === characterName || r.to === characterName).length
  }, [])

  useEffect(() => {
    if (!tooltipRef.current) {
      const tooltip = document.createElement('div')
      tooltip.className = 'graph-tooltip'
      tooltip.style.display = 'none'
      document.body.appendChild(tooltip)
      tooltipRef.current = tooltip
    }

    return () => {
      if (tooltipRef.current) {
        document.body.removeChild(tooltipRef.current)
        tooltipRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    if (!svgRef.current || !containerRef.current || !data) return

    const svg = d3.select(svgRef.current)
    const container = containerRef.current
    const width = container.clientWidth
    const height = 600

    svg.selectAll('*').remove()
    svg.attr('width', width).attr('height', height)

    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.1, 4])
      .on('zoom', (event) => {
        g.attr('transform', event.transform)
      })

    svg.call(zoom)

    const g = svg.append('g')

    const nodes: NodeData[] = data.characters.map(char => ({
      id: char.name,
      name: char.name,
      role: char.role,
      importance: calculateImportance(char.name, data.relations),
      connectionCount: data.relations.filter(r => r.from === char.name || r.to === char.name).length
    }))

    const links: LinkData[] = data.relations.map(rel => ({
      source: rel.from,
      target: rel.to,
      type: rel.type,
      strength: rel.strength
    }))

    const colorScale = d3.scaleSequential(d3.interpolateBlues)
      .domain([0, Math.max(...nodes.map(n => n.importance), 1)])

    const sizeScale = d3.scaleSqrt()
      .domain([0, Math.max(...nodes.map(n => n.importance), 1)])
      .range([8, 35])

    const linkWidthScale = d3.scaleLinear()
      .domain([1, 10])
      .range([1, 8])
      .clamp(true)

    const simulation = d3.forceSimulation<NodeData>(nodes)
      .force('link', d3.forceLink<NodeData, LinkData>(links)
        .id(d => d.id)
        .distance((d: LinkData) => 150 - d.strength * 8)
        .strength((d: LinkData) => d.strength / 10)
      )
      .force('charge', d3.forceManyBody().strength((d: d3.SimulationNodeDatum) => -300 - ((d as NodeData).importance || 0) * 50))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide<NodeData>().radius((d: NodeData) => sizeScale(d.importance || 0) + 10))

    const link = g.append('g')
      .attr('class', 'links')
      .selectAll('line')
      .data(links)
      .enter()
      .append('line')
      .attr('stroke', '#94a3b8')
      .attr('stroke-opacity', 0.6)
      .attr('stroke-width', d => linkWidthScale(d.strength))

    const linkLabel = g.append('g')
      .attr('class', 'link-labels')
      .selectAll('text')
      .data(links)
      .enter()
      .append('text')
      .text(d => d.type)
      .attr('font-size', '10px')
      .attr('fill', '#64748b')
      .attr('text-anchor', 'middle')
      .attr('dy', -5)
      .style('pointer-events', 'none')
      .style('opacity', 0)

    const node = g.append('g')
      .attr('class', 'nodes')
      .selectAll('g')
      .data(nodes)
      .enter()
      .append('g')
      .attr('class', 'cursor-pointer')
      .call(d3.drag<SVGGElement, NodeData>()
        .on('start', (event, d) => {
          if (!event.active) simulation.alphaTarget(0.3).restart()
          d.fx = d.x
          d.fy = d.y
        })
        .on('drag', (event, d) => {
          d.fx = event.x
          d.fy = event.y
        })
        .on('end', (event, d) => {
          if (!event.active) simulation.alphaTarget(0)
          d.fx = null
          d.fy = null
        })
      )

    node.append('circle')
      .attr('r', d => sizeScale(d.importance))
      .attr('fill', d => colorScale(d.importance))
      .attr('stroke', d => selectedCharacter === d.name ? '#f59e0b' : '#fff')
      .attr('stroke-width', d => selectedCharacter === d.name ? 4 : 2)
      .style('filter', 'drop-shadow(0 2px 4px rgba(0,0,0,0.1))')

    node.append('text')
      .text(d => d.name)
      .attr('font-size', d => Math.max(10, sizeScale(d.importance) / 2) + 'px')
      .attr('font-weight', '500')
      .attr('fill', '#1e293b')
      .attr('text-anchor', 'middle')
      .attr('dy', d => sizeScale(d.importance) + 15)
      .style('pointer-events', 'none')
      .style('text-shadow', '0 1px 2px rgba(255,255,255,0.8)')

    node.append('circle')
      .attr('r', 4)
      .attr('cx', d => sizeScale(d.importance) - 6)
      .attr('cy', d => -sizeScale(d.importance) + 6)
      .attr('fill', '#10b981')
      .style('opacity', d => d.importance > 2 ? 1 : 0)

    const tooltip = tooltipRef.current

    node
      .on('mouseenter', (_event, d) => {
        if (tooltip) {
          tooltip.style.display = 'block'
          tooltip.innerHTML = `
            <div class="font-semibold">${d.name}</div>
            <div class="text-gray-300 text-xs mt-1">${d.role}</div>
            <div class="text-gray-400 text-xs mt-1">关联: ${d.connectionCount} 人</div>
          `
        }

        link.attr('stroke-opacity', l => {
          const sourceId = typeof l.source === 'string' ? l.source : l.source.id
          const targetId = typeof l.target === 'string' ? l.target : l.target.id
          return (sourceId === d.id || targetId === d.id) ? 1 : 0.1
        })
        link.attr('stroke', l => {
          const sourceId = typeof l.source === 'string' ? l.source : l.source.id
          const targetId = typeof l.target === 'string' ? l.target : l.target.id
          return (sourceId === d.id || targetId === d.id) ? '#0ea5e9' : '#94a3b8'
        })

        linkLabel.style('opacity', l => {
          const sourceId = typeof l.source === 'string' ? l.source : l.source.id
          const targetId = typeof l.target === 'string' ? l.target : l.target.id
          return (sourceId === d.id || targetId === d.id) ? 1 : 0
        })

        node.selectAll('circle').attr('opacity', function() {
          const n = d3.select(this).datum() as NodeData
          const isConnected = links.some(l => {
            const sourceId = typeof l.source === 'string' ? l.source : l.source.id
            const targetId = typeof l.target === 'string' ? l.target : l.target.id
            return (sourceId === d.id && targetId === n.id) || (targetId === d.id && sourceId === n.id)
          })
          return n.id === d.id || isConnected ? 1 : 0.3
        })
      })
      .on('mousemove', (event) => {
        if (tooltip) {
          tooltip.style.left = (event.pageX + 10) + 'px'
          tooltip.style.top = (event.pageY - 10) + 'px'
        }
      })
      .on('mouseleave', () => {
        if (tooltip) {
          tooltip.style.display = 'none'
        }
        link.attr('stroke-opacity', 0.6).attr('stroke', '#94a3b8')
        linkLabel.style('opacity', 0)
        node.selectAll('circle').attr('opacity', 1)
      })
      .on('click', (event, d) => {
        event.stopPropagation()
        onNodeClick(d.name)
      })

    simulation.on('tick', () => {
      link
        .attr('x1', d => (d.source as NodeData).x || 0)
        .attr('y1', d => (d.source as NodeData).y || 0)
        .attr('x2', d => (d.target as NodeData).x || 0)
        .attr('y2', d => (d.target as NodeData).y || 0)

      linkLabel
        .attr('x', d => {
          const sx = (d.source as NodeData).x || 0
          const tx = (d.target as NodeData).x || 0
          return (sx + tx) / 2
        })
        .attr('y', d => {
          const sy = (d.source as NodeData).y || 0
          const ty = (d.target as NodeData).y || 0
          return (sy + ty) / 2
        })

      node.attr('transform', d => `translate(${d.x || 0},${d.y || 0})`)
    })

    return () => {
      simulation.stop()
    }
  }, [data, onNodeClick, selectedCharacter, calculateImportance])

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
      <div className="p-4 border-b border-gray-100 flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-800">人物关系图谱</h3>
        <div className="flex items-center space-x-4 text-sm text-gray-500">
          <div className="flex items-center space-x-1">
            <div className="w-3 h-3 rounded-full bg-blue-400"></div>
            <span>节点大小 = 重要程度</span>
          </div>
          <div className="flex items-center space-x-1">
            <div className="w-8 h-0.5 bg-gray-400"></div>
            <span>连线粗细 = 关系强度</span>
          </div>
        </div>
      </div>
      <div ref={containerRef} className="w-full">
        <svg
          ref={svgRef}
          className="w-full cursor-grab active:cursor-grabbing"
          style={{ minHeight: '600px' }}
        />
      </div>
      <div className="p-3 bg-gray-50 border-t border-gray-100 text-xs text-gray-500 flex items-center justify-between">
        <span>提示：拖拽节点调整位置 • 滚轮缩放 • 点击查看详情</span>
        <span>{data.characters.length} 个人物 · {data.relations.length} 条关系</span>
      </div>
    </div>
  )
}

export default CharacterGraph
