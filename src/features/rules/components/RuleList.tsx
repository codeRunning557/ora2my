import { useEffect, useRef, useState } from 'react';

import type { ReplacementRule } from '../../../shared/types/rules.js';

interface RuleListProps {
  rules: ReplacementRule[];
  onUpdateRule: (ruleId: string, patch: Partial<ReplacementRule>) => void | Promise<void>;
  onToggleRule: (ruleId: string) => void | Promise<void>;
  onMoveRule: (ruleId: string, direction: 'up' | 'down') => void | Promise<void>;
  onRemoveRule: (ruleId: string) => void | Promise<void>;
}

interface RuleListItemProps {
  index: number;
  total: number;
  rule: ReplacementRule;
  onUpdateRule: (ruleId: string, patch: Partial<ReplacementRule>) => void | Promise<void>;
  onToggleRule: (ruleId: string) => void | Promise<void>;
  onMoveRule: (ruleId: string, direction: 'up' | 'down') => void | Promise<void>;
  onRemoveRule: (ruleId: string) => void | Promise<void>;
}

interface RuleDraft {
  name: string;
  pattern: string;
  replacement: string;
}

const RuleListItem = ({
  index,
  total,
  rule,
  onUpdateRule,
  onToggleRule,
  onMoveRule,
  onRemoveRule
}: RuleListItemProps) => {
  const [draft, setDraft] = useState<RuleDraft>({
    name: rule.name,
    pattern: rule.pattern,
    replacement: rule.replacement
  });
  const composingFieldRef = useRef<keyof RuleDraft | null>(null);
  const focusedFieldRef = useRef<keyof RuleDraft | null>(null);

  useEffect(() => {
    setDraft((current) => ({
      name: focusedFieldRef.current === 'name' ? current.name : rule.name,
      pattern: focusedFieldRef.current === 'pattern' ? current.pattern : rule.pattern,
      replacement: focusedFieldRef.current === 'replacement' ? current.replacement : rule.replacement
    }));
  }, [rule.id, rule.name, rule.pattern, rule.replacement]);

  const commitField = (field: keyof RuleDraft, nextValue?: string) => {
    const value = nextValue ?? draft[field];
    if (value === rule[field]) {
      return;
    }

    void onUpdateRule(rule.id, { [field]: value });
  };

  const handleTextChange = (field: keyof RuleDraft, value: string) => {
    setDraft((current) => ({
      ...current,
      [field]: value
    }));
  };

  const handleCompositionStart = (field: keyof RuleDraft) => {
    composingFieldRef.current = field;
  };

  const handleCompositionEnd = (field: keyof RuleDraft, value: string) => {
    composingFieldRef.current = null;
    setDraft((current) => ({
      ...current,
      [field]: value
    }));
    commitField(field, value);
  };

  return (
    <article className="rule-card rule-card--compact" key={rule.id}>
      <div className="rule-card-head">
        <div className="rule-card-title">
          <input
            className="text-field text-field--compact"
            value={draft.name}
            onBlur={(event) => {
              focusedFieldRef.current = null;
              commitField('name', event.currentTarget.value);
            }}
            onChange={(event) => handleTextChange('name', event.target.value)}
            onCompositionEnd={(event) => handleCompositionEnd('name', event.currentTarget.value)}
            onCompositionStart={() => handleCompositionStart('name')}
            onFocus={() => {
              focusedFieldRef.current = 'name';
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && composingFieldRef.current !== 'name') {
                commitField('name', event.currentTarget.value);
                event.currentTarget.blur();
              }
            }}
          />
          <span className="rule-priority">P{rule.priority}</span>
        </div>
        <label className="toggle-line">
          <input checked={rule.enabled} onChange={() => void onToggleRule(rule.id)} type="checkbox" />
          ??
        </label>
      </div>

      <div className="rule-grid rule-grid--compact">
        <select
          className="select-field select-field--compact"
          value={rule.scope}
          onChange={(event) =>
            void onUpdateRule(rule.id, { scope: event.target.value as ReplacementRule['scope'] })
          }
        >
          <option value="table">??</option>
          <option value="column">??</option>
          <option value="alias">??</option>
          <option value="sql">?? SQL</option>
        </select>

        <select
          className="select-field select-field--compact"
          value={rule.mode}
          onChange={(event) =>
            void onUpdateRule(rule.id, { mode: event.target.value as ReplacementRule['mode'] })
          }
        >
          <option value="prefix">???</option>
          <option value="suffix">???</option>
          <option value="remove">????</option>
          <option value="regexReplace">????</option>
        </select>

        <input
          className="text-field text-field--compact"
          placeholder={rule.scope === 'sql' ? '???? SQL ???????' : 'pattern'}
          value={draft.pattern}
          onBlur={(event) => {
            focusedFieldRef.current = null;
            commitField('pattern', event.currentTarget.value);
          }}
          onChange={(event) => handleTextChange('pattern', event.target.value)}
          onCompositionEnd={(event) => handleCompositionEnd('pattern', event.currentTarget.value)}
          onCompositionStart={() => handleCompositionStart('pattern')}
          onFocus={() => {
            focusedFieldRef.current = 'pattern';
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && composingFieldRef.current !== 'pattern') {
              commitField('pattern', event.currentTarget.value);
              event.currentTarget.blur();
            }
          }}
        />

        <input
          className="text-field text-field--compact"
          placeholder={rule.scope === 'sql' ? '???? SQL ??' : 'replacement'}
          value={draft.replacement}
          onBlur={(event) => {
            focusedFieldRef.current = null;
            commitField('replacement', event.currentTarget.value);
          }}
          onChange={(event) => handleTextChange('replacement', event.target.value)}
          onCompositionEnd={(event) => handleCompositionEnd('replacement', event.currentTarget.value)}
          onCompositionStart={() => handleCompositionStart('replacement')}
          onFocus={() => {
            focusedFieldRef.current = 'replacement';
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && composingFieldRef.current !== 'replacement') {
              commitField('replacement', event.currentTarget.value);
              event.currentTarget.blur();
            }
          }}
        />
      </div>

      <div className="rule-actions rule-actions--compact">
        <button className="subtle-button button--small" onClick={() => void onMoveRule(rule.id, 'up')} disabled={index === 0} type="button">
          ??
        </button>
        <button
          className="subtle-button button--small"
          onClick={() => void onMoveRule(rule.id, 'down')}
          disabled={index === total - 1}
          type="button"
        >
          ??
        </button>
        <button className="ghost-button danger-button button--small" onClick={() => void onRemoveRule(rule.id)} type="button">
          ??
        </button>
      </div>
    </article>
  );
};

export const RuleList = ({
  rules,
  onUpdateRule,
  onToggleRule,
  onMoveRule,
  onRemoveRule
}: RuleListProps) => (
  <div className="rule-list rule-list--compact">
    {rules.length === 0 ? (
      <p className="empty-state">????????</p>
    ) : (
      rules.map((rule, index) => (
        <RuleListItem
          index={index}
          key={rule.id}
          onMoveRule={onMoveRule}
          onRemoveRule={onRemoveRule}
          onToggleRule={onToggleRule}
          onUpdateRule={onUpdateRule}
          rule={rule}
          total={rules.length}
        />
      ))
    )}
  </div>
);
