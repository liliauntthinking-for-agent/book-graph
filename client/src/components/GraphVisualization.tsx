import React, { useEffect, useRef, useCallback } from 'react';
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
  radius: number;
}

interface LinkDatum extends d3.SimulationLinkDatum<NodeDatum> {
  source: string | NodeDatum;
  target: string | NodeDatum;
  type: string;
  strength: number;
}

export const GraphVisualization: React.FC<GraphVisualizationProps> = ({
  characters,
  relations,
  selectedCharacter,
  onSelectCharacter,
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const simulationRef = useRef<d3.Simulation<NodeDatum, LinkDatum> | null>(null);

  const getRoleColor = useCallback((role: string): string => {
    const roleLower = role.toLowerCase();
    if (roleLower.includes('主角') || roleLower.includes('主')) {
      return '#ef4444'; // 红色 - 主角
    } else if (roleLower.includes('配') || roleLower.includes('次要')) {
      return '#3b82f6'; // 蓝色 - 配角
    } else if (roleLower.includes('反') || roleLower.includes('敌')) {
      return '#7c3aed'; // 紫色 - 反派
    } else if (roleLower.includes('龙') || roleLower.includes('路人')) {
      return '#9ca3af'; // 灰色 - 龙套
    }
    return '#10b981'; // 绿色 - 默认
  }, []);

  const getRoleSize = useCallback((role: string): number => {
    const roleLower = role.toLowerCase();
    if (roleLower.includes('主角') || roleLower.includes('主')) {
      return 25;
    } else if (roleLower.includes('配') || roleLower.includes('次要')) {
      return 18;
    } else if (roleLower.includes('反') || roleLower.includes('敌')) {
      return 20;
    }
    return 12;
  }, []);

  useEffect(() => {
    if (!svgRef.current || characters.length === 0) return;

    const svg = d3.select(svgRef.current);
    const width = svgRef.current.clientWidth;
    const height = svgRef.current.clientHeight;

    // 清空 SVG
    svg.selectAll('*').remove();

    // 创建节点和连线数据
    const nodes: NodeDatum[] = characters.map(c => ({
      id: c.name,
      name: c.name,
      role: c.role,
      radius: getRoleSize(c.role),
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

    // 创建力导向模拟
    const simulation = d3.forceSimulation<NodeDatum>(nodes)
      .force('link', d3.forceLink<NodeDatum, LinkDatum>(links).id(d => d.id).distance(100))
      .force('charge', d3.forceManyBody().strength(-300))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide<NodeDatum>().radius(d => d.radius + 10));

    simulationRef.current = simulation;

    // 创建连线
    const linkGroup = svg.append('g').attr('class', 'links');
    const link = linkGroup
      .selectAll('line')
      .data(links)
      .enter()
      .append('line')
      .attr('stroke', '#94a3b8')
      .attr('stroke-opacity', 0.6)
      .attr('stroke-width', d => Math.max(1, d.strength));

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
      .attr('stroke-width', 2)
      .attr('class', 'transition-all duration-300');

    // 添加节点标签
    node.append('text')
      .text(d => d.name)
      .attr('text-anchor', 'middle')
      .attr('dy', d => d.radius + 15)
      .attr('font-size', '12px')
      .attr('fill', '#374151')
      .attr('font-weight', '500');

    // 点击事件
    node.on('click', (event, d) => {
      event.stopPropagation();
      onSelectCharacter(d.name);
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
        const sourceName = typeof d.source === 'string' ? d.source : d.source.id;
        const targetName = typeof d.target === 'string' ? d.target : d.target.id;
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

    return () => {
      simulation.stop();
    };
  }, [characters, relations, selectedCharacter, onSelectCharacter, getRoleColor, getRoleSize]);

  return (
    <svg
      ref={svgRef}
      className="w-full h-full"
      style={{ minHeight: '500px' }}
    />
  );
};
