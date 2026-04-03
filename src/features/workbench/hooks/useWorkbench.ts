import { startTransition, useEffect, useState } from 'react';

import { createHistoryRecord } from '../../history/historyService.js';
import { markRendererPerformance } from '../../../shared/utils/performance.js';
import type {
  ConversionAnnotation,
  ConversionIssue,
  ConversionStats
} from '../../../core/conversion/index.js';
import type { HistoryRecord } from '../../../shared/types/history.js';
import type { MenuAction } from '../../../shared/types/ipc.js';
import type { ReplacementRule } from '../../../shared/types/rules.js';

const SAMPLE_SQL = `CREATE TABLE "EMP" (
  "EMP_ID" NUMBER(10),
  "EMP_NAME" VARCHAR2(100),
  "HIRED_AT" DATE,
  "STATUS" NUMBER(1,0) DEFAULT 0,
  CONSTRAINT "PK_EMP" PRIMARY KEY ("EMP_ID")
);

SELECT NVL("EMP_NAME", 'N/A') AS "DISPLAY_NAME", SYSDATE
FROM "EMP"
WHERE ROWNUM <= 10;`;

interface UseWorkbenchOptions {
  customRulesEnabled: boolean;
  rules: ReplacementRule[];
  externalInput: string | null;
  onExternalInputConsumed: () => void;
  onPersistHistory: (record: HistoryRecord) => void | Promise<void>;
}

let conversionModulePromise: Promise<typeof import('../../../core/conversion/index.js')> | null = null;
let formatterModulePromise: Promise<typeof import('sql-formatter')> | null = null;

const loadConversionModule = () => {
  conversionModulePromise ??= import('../../../core/conversion/index.js');
  return conversionModulePromise;
};

const loadFormatterModule = () => {
  formatterModulePromise ??= import('sql-formatter');
  return formatterModulePromise;
};

export const useWorkbench = ({
  customRulesEnabled,
  rules,
  externalInput,
  onExternalInputConsumed,
  onPersistHistory
}: UseWorkbenchOptions) => {
  const [inputSql, setInputSql] = useState(SAMPLE_SQL);
  const [outputSql, setOutputSql] = useState('');
  const [issues, setIssues] = useState<ConversionIssue[]>([]);
  const [annotations, setAnnotations] = useState<ConversionAnnotation[]>([]);
  const [stats, setStats] = useState<ConversionStats>({
    inputLineCount: SAMPLE_SQL.split('\n').length,
    outputLineCount: 0,
    annotationCount: 0,
    activeRuleCount: 0
  });
  const [identifierPreserved, setIdentifierPreserved] = useState(true);
  const [hasCopied, setHasCopied] = useState(false);

  useEffect(() => {
    if (!externalInput) {
      return;
    }

    setInputSql(externalInput);
    onExternalInputConsumed();
  }, [externalInput, onExternalInputConsumed]);

  const runConversion = async () => {
    const startedAt = performance.now();
    const { convertOracleToMySql } = await loadConversionModule();
    const result = convertOracleToMySql(inputSql, {
      annotate: true,
      preserveFormatting: false,
      applyCustomRules: customRulesEnabled,
      identifierRules: rules
    });

    startTransition(() => {
      setOutputSql(result.outputSql);
      setIssues(result.issues);
      setAnnotations(result.annotations);
      setStats(result.stats);
      setIdentifierPreserved(result.identifierPreserved);
      setHasCopied(false);
    });

    await markRendererPerformance({
      name: 'renderer:conversion-finished',
      durationMs: Math.round((performance.now() - startedAt) * 100) / 100,
      detail: `annotations=${result.annotations.length}`
    });

    await onPersistHistory(createHistoryRecord(inputSql, result.outputSql, customRulesEnabled));
  };

  const copyOutput = async () => {
    if (!outputSql.trim()) {
      return;
    }

    await window.ora2my.clipboard.writeText(outputSql);
    setHasCopied(true);
  };

  const clearAll = () => {
    setInputSql('');
    setOutputSql('');
    setIssues([]);
    setAnnotations([]);
    setStats({
      inputLineCount: 0,
      outputLineCount: 0,
      annotationCount: 0,
      activeRuleCount: 0
    });
    setIdentifierPreserved(true);
    setHasCopied(false);
  };

  const formatInput = async () => {
    if (!inputSql.trim()) {
      return;
    }

    const startedAt = performance.now();
    const { format } = await loadFormatterModule();

    setInputSql(
      format(inputSql, {
        language: 'mysql',
        keywordCase: 'upper',
        linesBetweenQueries: 1
      })
    );

    await markRendererPerformance({
      name: 'renderer:format-input',
      durationMs: Math.round((performance.now() - startedAt) * 100) / 100
    });
  };

  const formatOutput = async () => {
    if (!outputSql.trim()) {
      return;
    }

    const startedAt = performance.now();
    const { format } = await loadFormatterModule();

    setOutputSql(
      format(outputSql, {
        language: 'mysql',
        keywordCase: 'upper',
        linesBetweenQueries: 1
      })
    );

    await markRendererPerformance({
      name: 'renderer:format-output',
      durationMs: Math.round((performance.now() - startedAt) * 100) / 100
    });
  };

  useEffect(() => {
    const unsubscribe = window.ora2my.onMenuAction((action: MenuAction) => {
      if (action === 'convert') {
        void runConversion();
      }

      if (action === 'format') {
        void formatInput();
      }

      if (action === 'copy') {
        void copyOutput();
      }

      if (action === 'clear') {
        clearAll();
      }
    });

    return unsubscribe;
  }, [customRulesEnabled, inputSql, outputSql, rules, onPersistHistory]);

  return {
    inputSql,
    outputSql,
    issues,
    annotations,
    stats,
    identifierPreserved,
    hasCopied,
    setInputSql,
    runConversion,
    copyOutput,
    clearAll,
    formatInput,
    formatOutput
  };
};
