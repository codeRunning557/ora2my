interface ToolbarProps {
  onConvert: () => void;
  onCopy: () => void;
  onClear: () => void;
  onFormatInput: () => void;
  onFormatOutput: () => void;
  hasCopied: boolean;
}

export const Toolbar = ({
  onConvert,
  onCopy,
  onClear,
  onFormatInput,
  onFormatOutput,
  hasCopied
}: ToolbarProps) => (
  <div className="toolbar">
    <div className="toolbar-group">
      <button className="primary-button" onClick={onConvert} type="button">
        ????
      </button>
      <button className="ghost-button" onClick={onCopy} type="button">
        {hasCopied ? '???' : '????'}
      </button>
      <button className="ghost-button" onClick={onClear} type="button">
        ??
      </button>
    </div>
    <div className="toolbar-group">
      <button className="subtle-button" onClick={onFormatInput} type="button">
        ?????
      </button>
      <button className="subtle-button" onClick={onFormatOutput} type="button">
        ?????
      </button>
    </div>
  </div>
);
