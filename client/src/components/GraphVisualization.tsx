import React, { useEffect, useRef, useCallback, useState } from 'react';
import * as d3 from 'd3';
import type { Character, Relation } from '../types';

interface GraphVisualizationProps {
  characters: Character[];
  relations: Relation[];
  selectedCharacter: string | null;
  onSelectCharacter: (name: string | null) => void;
}

interface NodeDatum extends d3.SimulationNodeDatum {
  id: string;
  name: string;
  role: string;
  weight: number;
  radius: number;
}

interface LinkDatum extends d3.SimulationLinkDatum<NodeDatum> {
  source: string | NodeDatum;
  target: string | NodeDatum;
  type: string;
  strength: number;
}

// 渲染图谱的核心函数
function renderGraph(
  svgElement: SVGSVGElement,
  characters: Character[],
  relations: Relation[],
  selectedCharacter: string | null,
  onSelectCharacter: (name: string | null) => void,
  getRoleColor: (role: string) => string,
  getWeightSize: (weight: number) => number
): d3.Simulation<NodeDatum, LinkDatum> {
  const svg = d3.select(svgElement);
  const width = svgElement.clientWidth;
  const height = svgElement.clientHeight;

  // 清空 SVG
  svg.selectAll('*').remove();

  // 创建节点和连线数据
  const nodes: NodeDatum[] = characters.map(c => ({
    id: c.name,
    name: c.name,
    role: c.role,
    weight: c.weight || 10,
    radius: getWeightSize(c.weight || 10),
  }));

  const nodeMap = new Map(nodes.map(n => [n.id, n]));

  const links: LinkDatum[] = relations
    .filter(r => nodeMap.has(r.from) && nodeMap.has(r.to))
    .map(r => ({
      source: r.from,
      target: r.to,
      type: r.type,
      strength: r.strength,
    }));

  // 如果有选中人物，预计算其所有关系（用于悬停显示）
  // 存储多条关系记录，显示时取 strength 最高且最新的
  const selectedRelationsMap = new Map<string, Array<{ type: string; strength: number; chapter: number }>>();
  if (selectedCharacter) {
    for (const rel of relations) {
      if (rel.from === selectedCharacter && nodeMap.has(rel.to)) {
        const list = selectedRelationsMap.get(rel.to) || [];
        list.push({ type: rel.type, strength: rel.strength, chapter: rel.chapter || 0 });
        selectedRelationsMap.set(rel.to, list);
      } else if (rel.to === selectedCharacter && nodeMap.has(rel.from)) {
        const list = selectedRelationsMap.get(rel.from) || [];
        list.push({ type: rel.type, strength: rel.strength, chapter: rel.chapter || 0 });
        selectedRelationsMap.set(rel.from, list);
      }
    }
  }

  // 创建力导向模拟
  const simulation = d3.forceSimulation<NodeDatum>(nodes)
    .force('link', d3.forceLink<NodeDatum, LinkDatum>(links).id(d => d.id).distance(120))
    .force('charge', d3.forceManyBody().strength(-400))
    .force('center', d3.forceCenter(width / 2, height / 2))
    .force('collision', d3.forceCollide<NodeDatum>().radius(d => d.radius + 15));

  // 创建连线
  const linkGroup = svg.append('g').attr('class', 'links');
  const link = linkGroup
    .selectAll('line')
    .data(links)
    .enter()
    .append('line')
    .attr('stroke', '#94a3b8')
    .attr('stroke-opacity', 0.6)
    .attr('stroke-width', d => Math.max(1, d.strength * 1.5));

  // 创建节点组
  const nodeGroup = svg.append('g').attr('class', 'nodes');
  const node = nodeGroup
    .selectAll('g')
    .data(nodes)
    .enter()
    .append('g')
    .attr('class', 'node')
    .style('cursor', 'pointer')
    .call(d3.drag<SVGGElement, NodeDatum>()
      .on('start', (event, d) => {
        if (!event.active) simulation.alphaTarget(0.3).restart();
        d.fx = d.x;
        d.fy = d.y;
      })
      .on('drag', (event, d) => {
        d.fx = event.x;
        d.fy = event.y;
      })
      .on('end', (event, d) => {
        if (!event.active) simulation.alphaTarget(0);
        d.fx = null;
        d.fy = null;
      })
    );

  // 添加节点圆形
  node.append('circle')
    .attr('r', d => d.radius)
    .attr('fill', d => getRoleColor(d.role))
    .attr('stroke', '#fff')
    .attr('stroke-width', 2);

  // 添加节点标签
  node.append('text')
    .text(d => d.name)
    .attr('text-anchor', 'middle')
    .attr('dy', d => d.radius + 18)
    .attr('font-size', '14px')
    .attr('fill', '#374151')
    .attr('font-weight', '500');

  // 创建 tooltip 容器（在节点之后，确保在最上层）
  const tooltip = svg.append('foreignObject')
    .attr('class', 'tooltip')
    .attr('width', 200)
    .attr('height', 120)
    .style('opacity', 0)
    .style('pointer-events', 'none');

  const tooltipDiv = tooltip.append('xhtml:div')
    .style('background', '#1f2937')
    .style('border-radius', '8px')
    .style('padding', '8px 12px')
    .style('max-width', '180px')
    .style('word-wrap', 'break-word')
    .style('text-align', 'center')
    .style('color', '#fff')
    .style('font-size', '13px');

  // 点击事件
  node.on('click', (event, d) => {
    event.stopPropagation();
    onSelectCharacter(d.name);
  });

  // 悬停显示关系（仅当有选中人物时）
  node.on('mouseover', function(_event, d) {
    if (selectedCharacter && selectedRelationsMap.has(d.name) && d.name !== selectedCharacter) {
      const relations = selectedRelationsMap.get(d.name)!;
      // 取 strength 最高且最新的那条（strength 相同则取 chapter 最大）
      const best = relations.reduce((prev, curr) => {
        if (curr.strength > prev.strength) return curr;
        if (curr.strength === prev.strength && curr.chapter > prev.chapter) return curr;
        return prev;
      });
      tooltipDiv.text(best.type);
      tooltip
        .attr('x', (d.x || 0) - 100)
        .attr('y', (d.y || 0) - d.radius - 70)
        .style('opacity', 1);
    }
  });

  node.on('mouseout', () => {
    tooltip.style('opacity', 0);
  });

  // 背景点击取消选择
  svg.on('click', () => {
    onSelectCharacter(null);
  });

  // 高亮选中节点
  if (selectedCharacter) {
    node.selectAll('circle')
      .attr('opacity', function() {
        const d = d3.select<SVGCircleElement, NodeDatum>(this as SVGCircleElement).datum();
        return d.name === selectedCharacter ? 1 : 0.3;
      });

    link.attr('opacity', (d: LinkDatum) => {
      const sourceName = typeof d.source === 'string' ? d.source : (d.source as NodeDatum).id;
      const targetName = typeof d.target === 'string' ? d.target : (d.target as NodeDatum).id;
      return (sourceName === selectedCharacter || targetName === selectedCharacter) ? 1 : 0.1;
    });
  }

  // 更新位置
  simulation.on('tick', () => {
    link
      .attr('x1', d => (d.source as NodeDatum).x || 0)
      .attr('y1', d => (d.source as NodeDatum).y || 0)
      .attr('x2', d => (d.target as NodeDatum).x || 0)
      .attr('y2', d => (d.target as NodeDatum).y || 0);

    node.attr('transform', d => `translate(${d.x || 0},${d.y || 0})`);
  });

  return simulation;
}

export const GraphVisualization: React.FC<GraphVisualizationProps> = ({
  characters,
  relations,
  selectedCharacter,
  onSelectCharacter,
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const fullscreenSvgRef = useRef<SVGSVGElement>(null);
  const simulationRef = useRef<d3.Simulation<NodeDatum, LinkDatum> | null>(null);
  const fullscreenSimulationRef = useRef<d3.Simulation<NodeDatum, LinkDatum> | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const getRoleColor = useCallback((role: string): string => {
    const roleLower = role.toLowerCase();
    if (roleLower.includes('主角') || roleLower.includes('主')) {
      return '#ef4444';
    } else if (roleLower.includes('配') || roleLower.includes('次要')) {
      return '#3b82f6';
    } else if (roleLower.includes('反') || roleLower.includes('敌')) {
      return '#7c3aed';
    } else if (roleLower.includes('龙') || roleLower.includes('路人')) {
      return '#9ca3af';
    }
    return '#10b981';
  }, []);

  // 根据权重计算圆的大小（权重0-1000映射到半径12-35）
  const getWeightSize = useCallback((weight: number): number => {
    const MIN_RADIUS = 12;
    const MAX_RADIUS = 35;
    const MAX_WEIGHT = 1000;
    // 线性映射
    const radius = MIN_RADIUS + (weight / MAX_WEIGHT) * (MAX_RADIUS - MIN_RADIUS);
    return Math.round(radius);
  }, []);

  // 全屏时权重映射稍大
  const getWeightSizeFullscreen = useCallback((weight: number): number => {
    const MIN_RADIUS = 15;
    const MAX_RADIUS = 45;
    const MAX_WEIGHT = 1000;
    const radius = MIN_RADIUS + (weight / MAX_WEIGHT) * (MAX_RADIUS - MIN_RADIUS);
    return Math.round(radius);
  }, []);

  // 正常视图渲染
  useEffect(() => {
    if (!svgRef.current || characters.length === 0) return;

    if (simulationRef.current) {
      simulationRef.current.stop();
    }

    simulationRef.current = renderGraph(
      svgRef.current,
      characters,
      relations,
      selectedCharacter,
      onSelectCharacter,
      getRoleColor,
      getWeightSize
    );

    return () => {
      if (simulationRef.current) {
        simulationRef.current.stop();
      }
    };
  }, [characters, relations, selectedCharacter, onSelectCharacter, getRoleColor, getWeightSize]);

  // 全屏视图渲染
  useEffect(() => {
    if (!isFullscreen || !fullscreenSvgRef.current || characters.length === 0) return;

    if (fullscreenSimulationRef.current) {
      fullscreenSimulationRef.current.stop();
    }

    fullscreenSimulationRef.current = renderGraph(
      fullscreenSvgRef.current,
      characters,
      relations,
      selectedCharacter,
      onSelectCharacter,
      getRoleColor,
      getWeightSizeFullscreen
    );

    return () => {
      if (fullscreenSimulationRef.current) {
        fullscreenSimulationRef.current.stop();
      }
    };
  }, [isFullscreen, characters, relations, selectedCharacter, onSelectCharacter, getRoleColor, getWeightSizeFullscreen]);

  // ESC 键退出全屏
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen]);

  return (
    <>
      {/* 正常视图容器 */}
      <div className="relative w-full h-full">
        <svg
          ref={svgRef}
          className="w-full h-full"
          style={{ minHeight: '500px' }}
        />
        {/* 全屏按钮 */}
        <button
          onClick={() => setIsFullscreen(true)}
          className="absolute top-3 right-3 p-2 bg-white/90 hover:bg-white rounded-lg shadow-md border border-gray-200 transition-all"
          title="全屏查看"
        >
          <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
          </svg>
        </button>
      </div>

      {/* 全屏视图 */}
      {isFullscreen && (
        <div className="fixed inset-0 z-50 bg-white">
          {/* 头部工具栏 */}
          <div className="absolute top-0 left-0 right-0 h-14 bg-gray-50 border-b border-gray-200 flex items-center justify-between px-4">
            <div className="flex items-center space-x-3">
              <h3 className="text-lg font-semibold text-gray-800">人物关系图谱</h3>
              <span className="text-sm text-gray-500">
                {characters.length} 人物 · {relations.length} 关系
              </span>
            </div>
            <button
              onClick={() => setIsFullscreen(false)}
              className="flex items-center space-x-2 px-3 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg transition-all"
            >
              <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
              <span className="text-sm text-gray-600">退出全屏</span>
            </button>
          </div>

          {/* 图谱区域 */}
          <svg
            ref={fullscreenSvgRef}
            className="w-full h-full pt-14"
          />
        </div>
      )}
    </>
  );
};