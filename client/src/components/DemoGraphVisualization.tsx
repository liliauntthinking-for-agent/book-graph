import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import type { Character, Relation } from '../types';

interface DemoGraphProps {
  characters: Character[];
  relations: Relation[];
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

export const DemoGraphVisualization: React.FC<DemoGraphProps> = ({
  characters,
  relations,
}) => {
  const svgRef = useRef<SVGSVGElement>(null);

  const getRoleColor = (role: string): string => {
    const roleLower = role.toLowerCase();
    if (roleLower.includes('主角') || roleLower.includes('主')) {
      return '#f43f5e';
    } else if (roleLower.includes('配')) {
      return '#06b6d4';
    } else if (roleLower.includes('反') || roleLower.includes('敌')) {
      return '#64748b';
    }
    return '#10b981';
  };

  useEffect(() => {
    if (!svgRef.current || characters.length === 0) return;

    const svg = d3.select(svgRef.current);
    const width = svgRef.current.clientWidth;
    const height = svgRef.current.clientHeight;

    svg.selectAll('*').remove();

    // Smaller radius for demo
    const getRadius = (weight: number) => {
      const MIN_RADIUS = 10;
      const MAX_RADIUS = 22;
      return Math.round(MIN_RADIUS + (weight / 1000) * (MAX_RADIUS - MIN_RADIUS));
    };

    const nodes: NodeDatum[] = characters.map(c => ({
      id: c.name,
      name: c.name,
      role: c.role,
      weight: c.weight || 10,
      radius: getRadius(c.weight || 10),
      // Start near center
      x: width / 2 + (Math.random() - 0.5) * 60,
      y: height / 2 - 20 + (Math.random() - 0.5) * 40,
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

    const simulation = d3.forceSimulation<NodeDatum>(nodes)
      .force('link', d3.forceLink<NodeDatum, LinkDatum>(links).id(d => d.id).distance(70))
      .force('charge', d3.forceManyBody().strength(-200))
      .force('center', d3.forceCenter(width / 2, height / 2 - 30))
      .force('collision', d3.forceCollide<NodeDatum>().radius(d => d.radius + 6));

    // Pre-run simulation
    simulation.tick(80);

    // Draw links
    svg.append('g')
      .selectAll('line')
      .data(links)
      .enter()
      .append('line')
      .attr('stroke', '#cbd5e1')
      .attr('stroke-opacity', 0.6)
      .attr('stroke-width', d => Math.max(1, d.strength * 1.2));

    // Draw nodes
    const nodeGroup = svg.append('g');

    const node = nodeGroup
      .selectAll('g')
      .data(nodes)
      .enter()
      .append('g');

    node.append('circle')
      .attr('r', d => d.radius)
      .attr('fill', d => getRoleColor(d.role))
      .attr('stroke', '#fff')
      .attr('stroke-width', 2)
      .attr('filter', 'drop-shadow(0 1px 2px rgba(0,0,0,0.1))');

    node.append('text')
      .text(d => d.name)
      .attr('text-anchor', 'middle')
      .attr('dy', d => d.radius + 12)
      .attr('font-size', '11px')
      .attr('font-weight', '500')
      .attr('fill', '#64748b');

    // Update positions
    simulation.on('tick', () => {
      svg.selectAll('line')
        .attr('x1', d => ((d as any).source as NodeDatum).x || 0)
        .attr('y1', d => ((d as any).source as NodeDatum).y || 0)
        .attr('x2', d => ((d as any).target as NodeDatum).x || 0)
        .attr('y2', d => ((d as any).target as NodeDatum).y || 0);

      node.attr('transform', (d: any) => `translate(${d.x || 0},${d.y || 0})`);
    });

    return () => {
      simulation.stop();
    };
  }, [characters, relations]);

  return (
    <svg
      ref={svgRef}
      className="w-full h-full"
      style={{ minHeight: '300px' }}
    />
  );
};