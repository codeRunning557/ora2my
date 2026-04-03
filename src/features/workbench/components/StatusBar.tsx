import type { ConversionAnnotation, ConversionIssue, ConversionStats } from '../../../core/conversion/index.js';

interface StatusBarProps {
  issues: ConversionIssue[];
  annotations: ConversionAnnotation[];
  stats: ConversionStats;
  identifierPreserved: boolean;
}

export const StatusBar = ({
  issues,
  annotations,
  stats,
  identifierPreserved
}: StatusBarProps) => (
  <footer className="status-bar">
    <span>{issues.length} diagnostics</span>
    <span>{annotations.length} annotations</span>
    <span>{stats.outputLineCount} output lines</span>
    <span>{identifierPreserved ? '???????' : '???????????'}</span>
  </footer>
);
