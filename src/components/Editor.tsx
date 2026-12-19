import React, { useEffect, useState } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { oneDark } from '@codemirror/theme-one-dark';
import languages, { LanguageName } from './Languages';

const CopyIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="11" height="11" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>
);

interface ExecutionResult {
  stdout: string | null;
  stderr: string | null;
  compile_output: string | null;
  status: { id: number; description: string };
  time: string | null;
  memory: number | null;
}

const Editor = () => {
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [code, setCode] = useState(languages.python.sampleCode);
  const [filename, setFileName] = useState('main.py');
  const [codeByLanguage, setCodeByLanguage] = useState<Record<LanguageName, string>>({
    c: languages.c.sampleCode,
    cpp: languages.cpp.sampleCode,
    java: languages.java.sampleCode,
    python: languages.python.sampleCode,
    javascript: languages.javascript.sampleCode,
    go: languages.go.sampleCode,
    php: languages.php.sampleCode,
  });
  const [stdin, setStdin] = useState('');
  const [output, setOutput] = useState('');
  const [executionResult, setExecutionResult] = useState<ExecutionResult | null>(null);
  const [language, setLanguage] = useState<LanguageName>('python');
  const [isError, setIsError] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setIsDarkMode(window.matchMedia('(prefers-color-scheme: dark)').matches);
  }, []);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault();
        void handleRunCode();
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  });

  const handleLanguageChange = (lang: LanguageName) => {
    setLanguage(lang);
    setOutput('');
    setExecutionResult(null);
    setIsError(false);
    setFileName(`main${languages[lang].fileExtension}`);
    setCode(codeByLanguage[lang]);
  };

  const handleCodeChange = (value: string) => {
    setCode(value);
    setCodeByLanguage((current) => ({ ...current, [language]: value }));
  };

  const executeCode = async (): Promise<ExecutionResult> => {
    const response = await fetch('/api/execute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ source_code: code, language_id: languages[language].judge0Id, stdin }),
    });
    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || `Server returned ${response.status}`);
    }

    return result;
  };

  const handleRunCode = async () => {
    setIsLoading(true);
    setOutput('');
    setExecutionResult(null);
    setIsError(false);

    try {
      const result = await executeCode();
      const sections = [
        result.stdout,
        result.compile_output ? `Compilation output:\n${result.compile_output}` : null,
        result.stderr ? `Standard error:\n${result.stderr}` : null,
      ].filter((section): section is string => Boolean(section));
      setExecutionResult(result);
      setIsError(result.status.id !== 3);
      setOutput(sections.join('\n\n') || 'Program finished with no output.');
    } catch (error) {
      setIsError(true);
      setExecutionResult(null);
      setOutput(`Could not execute code.\n${error instanceof Error ? error.message : String(error)}\n\nMake sure the backend service is available.`);
    } finally {
      setIsLoading(false);
    }
  };

  const copyCode = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  const downloadCode = () => {
    const blob = new Blob([code], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const languageLabel = languages[language].label;
  const statusLabel = executionResult?.status.description ?? (output ? 'Execution failed' : 'Waiting for execution');

  return (
    <main className={`ide-app ${isDarkMode ? 'theme-dark' : 'theme-light'}`}>
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">&lt;/&gt;</div>
          <span>Code<span>Space</span></span>
        </div>
        <div className="topbar-actions">
          <label className="language-select-label">
            <span>Language</span>
            <select
              aria-label="Select programming language"
              value={language}
              onChange={(event) => handleLanguageChange(event.target.value as LanguageName)}
            >
              {Object.entries(languages).map(([key, config]) => (
                <option key={key} value={key}>{config.label}</option>
              ))}
            </select>
          </label>
          <div className="status-pill"><span /> Judge0 CE</div>
          <button className="icon-button" onClick={() => setIsDarkMode((value) => !value)} title="Toggle theme" aria-label="Toggle theme">
            {isDarkMode ? (
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.65 17.65l1.42 1.42M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.65 6.35l1.42-1.42"/></svg>
            ) : (
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z"/></svg>
            )}
          </button>
          <button className="run-button" onClick={handleRunCode} disabled={isLoading}>
            {isLoading ? <span className="spinner" /> : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8V4Z"/></svg>}
            <span>{isLoading ? 'Running' : 'Run code'}</span>
            <kbd>Ctrl ↵</kbd>
          </button>
        </div>
      </header>

      <section className="workspace">
        <aside className="language-rail">
          <div className="rail-label">Languages</div>
          <div className="language-list">
            {(Object.keys(languages) as LanguageName[]).map((lang) => {
              const config = languages[lang];
              return (
              <button
                key={lang}
                className={`language-button ${language === lang ? 'active' : ''}`}
                onClick={() => handleLanguageChange(lang)}
                title={config.label}
                aria-label={`Select ${config.label}`}
              >
                <img src={config.icon} alt="" />
                <span>{config.label}</span>
              </button>
              );
            })}
          </div>
        </aside>

        <div className="editor-panel">
          <div className="panel-toolbar">
            <div className="file-tab">
              <span className="file-dot" />
              <span>{filename}</span>
            </div>
            <div className="toolbar-actions">
              <button onClick={copyCode} title="Copy code"><CopyIcon /><span>{copied ? 'Copied' : 'Copy'}</span></button>
              <button onClick={downloadCode} title="Download file">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>
                <span>Save</span>
              </button>
            </div>
          </div>
          <div className="editor-surface">
            <CodeMirror
              value={code}
              height="100%"
              extensions={[languages[language].extension()]}
              theme={isDarkMode ? oneDark : 'light'}
              onChange={handleCodeChange}
              basicSetup={{
                lineNumbers: true,
                foldGutter: true,
                highlightActiveLine: true,
                highlightActiveLineGutter: true,
                bracketMatching: true,
                autocompletion: true,
              }}
            />
          </div>
          <div className="stdin-panel">
            <label htmlFor="stdin-input">Custom input (stdin)</label>
            <textarea
              id="stdin-input"
              value={stdin}
              onChange={(event) => setStdin(event.target.value)}
              placeholder="Enter input for your program..."
              spellCheck={false}
            />
          </div>
          <div className="editor-footer">
            <span>Ln 1, Col 1</span>
            <span>Spaces: 2</span>
            <span>{languageLabel}</span>
          </div>
        </div>

        <aside className="output-panel">
          <div className="output-header">
            <div>
              <span className={`output-indicator ${output ? (isError ? 'error' : 'success') : ''}`} />
              <h2>Output</h2>
            </div>
            <button
              className="clear-button"
              onClick={() => {
                setOutput('');
                setExecutionResult(null);
                setIsError(false);
              }}
              disabled={!output}
            >
              Clear output
            </button>
          </div>
          <div className="output-body">
            {isLoading ? (
              <div className="output-empty running">
                <span className="spinner large" />
                <p>Executing code...</p>
              </div>
            ) : output ? (
              <>
                {executionResult && (
                  <div className={`execution-summary ${isError ? 'error-output' : ''}`}>
                    <strong>{executionResult.status.description}</strong>
                    <span>Time: {executionResult.time ?? '—'} s</span>
                    <span>Memory: {executionResult.memory === null ? '—' : `${executionResult.memory} KB`}</span>
                  </div>
                )}
                <pre className={isError ? 'error-output' : ''}>{output}</pre>
              </>
            ) : (
              <div className="output-empty">
                <div className="terminal-icon">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 17l6-5-6-5M12 19h8"/></svg>
                </div>
                <h3>Ready to run</h3>
                <p>Your program output will appear here.</p>
                <button onClick={handleRunCode}><span>▶</span> Run code</button>
              </div>
            )}
          </div>
          <div className="output-footer">
            <span><i /> {isLoading ? 'Executing' : statusLabel}</span>
          </div>
        </aside>
      </section>
    </main>
  );
};

export default Editor;
