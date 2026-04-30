import React, { useEffect, useRef, useCallback, useState } from 'react';
import { motion } from 'framer-motion';
import * as d3 from 'd3';
import { ArrowsOut, X } from '@phosphor-icons/react';
import type { Character, Relation } from '../types';

interface GraphVisualizationProps {
  characters: Character[];
  relations: Relation[];
  selectedCharacter: string | null;
  onSelectCharacter: (name: string | null) => void;
  isDemo?: boolean;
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

function renderGraph(
  svgElement: SVGSVGElement,
  characters: Character[],
  relations: Relation[],
  selectedCharacter: string | null,
  onSelectCharacter: (name: string | null) => void,
  getRoleColor: (role: string) => string,
  getWeightSize: (weight: number) => number,
  isDemo: boolean = false
): d3.Simulation<NodeDatum, LinkDatum> {
  const svg = d3.select(svgElement);
  const width = svgElement.clientWidth;
  const height = svgElement.clientHeight;

  svg.selectAll('*').remove();

  // Add subtle padding for demo to prevent nodes from being cut off
  const padding = isDemo ? 30 : 0;
  const effectiveWidth = width - padding * 2;
  const effectiveHeight = height - padding * 2;

  const nodes: NodeDatum[] = characters.map(c => ({
    id: c.name,
    name: c.name,
    role: c.role,
    weight: c.weight || 10,
    radius: getWeightSize(c.weight || 10),
    // Initialize positions at center with slight random offset
    x: effectiveWidth / 2 + padding + (Math.random() - 0.5) * 80,
    y: effectiveHeight / 2 + padding + (Math.random() - 0.5) * 60,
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

  const simulation = d3.forceSimulation<NodeDatum>(nodes)
    .force('link', d3.forceLink<NodeDatum, LinkDatum>(links).id(d => d.id).distance(80))
    .force('charge', d3.forceManyBody().strength(-300))
    .force('center', d3.forceCenter(effectiveWidth / 2 + padding, effectiveHeight / 2 + padding))
    .force('collision', d3.forceCollide<NodeDatum>().radius(d => d.radius + 8));

  // Run simulation for more iterations to stabilize
  simulation.tick(50);

  const linkGroup = svg.append('g').attr('class', 'links');
  const link = linkGroup
    .selectAll('line')
    .data(links)
    .enter()
    .append('line')
    .attr('stroke', '#94a3b8')
    .attr('stroke-opacity', 0.5)
    .attr('stroke-width', d => Math.max(1, d.strength * 1.5));

  const nodeGroup = svg.append('g').attr('class', 'nodes');
  const node = nodeGroup
    .selectAll('g')
    .data(nodes)
    .enter()
    .append('g')
    .attr('class', 'node')
    .style('cursor', isDemo ? 'default' : 'pointer');

  // Only enable drag for non-demo
  if (!isDemo) {
    node.call(d3.drag<SVGGElement, NodeDatum>()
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
  }

  node.append('circle')
    .attr('r', d => d.radius)
    .attr('fill', d => getRoleColor(d.role))
    .attr('stroke', '#fff')
    .attr('stroke-width', 3)
    .attr('filter', 'drop-shadow(0 2px 4px rgba(0,0,0,0.1))');

  node.append('text')
    .text(d => d.name)
    .attr('text-anchor', 'middle')
    .attr('dy', d => d.radius + 14)
    .attr('font-size', '12px')
    .attr('font-weight', '500')
    .attr('fill', '#475569');

  const tooltip = svg.append('foreignObject')
    .attr('class', 'tooltip')
    .attr('width', 200)
    .attr('height', 80)
    .style('opacity', 0)
    .style('pointer-events', 'none');

  const tooltipDiv = tooltip.append('xhtml:div')
    .style('background', 'linear-gradient(135deg, #0f766e 0%, #14b8a6 100%)')
    .style('border-radius', '12px')
    .style('padding', '10px 14px')
    .style('color', '#fff')
    .style('font-size', '13px')
    .style('font-weight', '500')
    .style('text-align', 'center');

  // Only add interactivity for non-demo
  if (!isDemo) {
    node.on('click', (event, d) => {
      event.stopPropagation();
      onSelectCharacter(d.name);
    });

    node.on('mouseover', function(_event, d) {
      if (selectedCharacter && selectedRelationsMap.has(d.name) && d.name !== selectedCharacter) {
        const relations = selectedRelationsMap.get(d.name)!;
        const best = relations.reduce((prev, curr) => {
          if (curr.strength > prev.strength) return curr;
          if (curr.strength === prev.strength && curr.chapter > prev.chapter) return curr;
          return prev;
        });
        tooltipDiv.text(best.type);
        tooltip
          .attr('x', (d.x || 0) - 100)
          .attr('y', (d.y || 0) - d.radius - 60)
          .style('opacity', 1);
      }
    });

    node.on('mouseout', () => {
      tooltip.style('opacity', 0);
    });

    svg.on('click', () => {
      onSelectCharacter(null);
    });
  }

  if (selectedCharacter) {
    node.selectAll('circle')
      .attr('opacity', function() {
        const d = d3.select<SVGCircleElement, NodeDatum>(this as SVGCircleElement).datum();
        return d.name === selectedCharacter ? 1 : 0.25;
      });

    link.attr('opacity', (d: LinkDatum) => {
      const sourceName = typeof d.source === 'string' ? d.source : (d.source as NodeDatum).id;
      const targetName = typeof d.target === 'string' ? d.target : (d.target as NodeDatum).id;
      return (sourceName === selectedCharacter || targetName === selectedCharacter) ? 1 : 0.08;
    });
  }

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
  isDemo = false,
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const fullscreenSvgRef = useRef<SVGSVGElement>(null);
  const simulationRef = useRef<d3.Simulation<NodeDatum, LinkDatum> | null>(null);
  const fullscreenSimulationRef = useRef<d3.Simulation<NodeDatum, LinkDatum> | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Updated color palette - no AI purple
  const getRoleColor = useCallback((role: string): string => {
    const roleLower = role.toLowerCase();
    if (roleLower.includes('主角') || roleLower.includes('主')) {
      return '#f43f5e'; // Rose for protagonist
    } else if (roleLower.includes('配') || roleLower.includes('次要')) {
      return '#06b6d4'; // Cyan for supporting
    } else if (roleLower.includes('反') || roleLower.includes('敌')) {
      return '#64748b'; // Slate for antagonist (avoiding purple)
    } else if (roleLower.includes('龙') || roleLower.includes('路人')) {
      return '#9ca3af';
    }
    return '#10b981'; // Emerald for others
  }, []);

  const getWeightSize = useCallback((weight: number): number => {
    // Smaller nodes for better fit
    const MIN_RADIUS = isDemo ? 8 : 12;
    const MAX_RADIUS = isDemo ? 20 : 28;
    const MAX_WEIGHT = 1000;
    const radius = MIN_RADIUS + (weight / MAX_WEIGHT) * (MAX_RADIUS - MIN_RADIUS);
    return Math.round(radius);
  }, [isDemo]);

  const getWeightSizeFullscreen = useCallback((weight: number): number => {
    const MIN_RADIUS = 14;
    const MAX_RADIUS = 36;
    const MAX_WEIGHT = 1000;
    const radius = MIN_RADIUS + (weight / MAX_WEIGHT) * (MAX_RADIUS - MIN_RADIUS);
    return Math.round(radius);
  }, []);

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
      getWeightSize,
      isDemo
    );

    return () => {
      if (simulationRef.current) {
        simulationRef.current.stop();
      }
    };
  }, [characters, relations, selectedCharacter, onSelectCharacter, getRoleColor, getWeightSize, isDemo]);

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
      getWeightSizeFullscreen,
      isDemo
    );

    return () => {
      if (fullscreenSimulationRef.current) {
        fullscreenSimulationRef.current.stop();
      }
    };
  }, [isFullscreen, characters, relations, selectedCharacter, onSelectCharacter, getRoleColor, getWeightSizeFullscreen, isDemo]);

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
      {/* Normal view */}
      <div className="relative w-full h-full">
        <svg
          ref={svgRef}
          className="w-full h-full"
          style={{ minHeight: '500px' }}
        />
        {!isDemo && (
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setIsFullscreen(true)}
            className="absolute top-4 right-4 p-2.5 glass rounded-xl shadow-lg hover:shadow-xl transition-shadow"
            title="全屏查看"
          >
            <ArrowsOut size={20} weight="duotone" className="text-slate-600" />
          </motion.button>
        )}
      </div>

      {/* Fullscreen view */}
      {isFullscreen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-white"
        >
          {/* Toolbar */}
          <motion.div
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.1 }}
            className="absolute top-0 left-0 right-0 h-14 glass border-b border-slate-200/50 flex items-center justify-between px-6"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-400 to-cyan-500 flex items-center justify-center">
                <ArrowsOut size={16} weight="duotone" className="text-white" />
              </div>
              <h3 className="text-lg font-semibold text-slate-800">人物关系图谱</h3>
              <span className="text-sm text-slate-500 bg-slate-100 px-2 py-1 rounded-lg">
                {characters.length} 人物 · {relations.length} 关系
              </span>
            </div>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setIsFullscreen(false)}
              className="flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
            >
              <X size={18} weight="duotone" className="text-slate-600" />
              <span className="text-sm text-slate-600">退出全屏</span>
            </motion.button>
          </motion.div>

          {/* Graph area */}
          <svg
            ref={fullscreenSvgRef}
            className="w-full h-full pt-14"
          />
        </motion.div>
      )}
    </>
  );
};