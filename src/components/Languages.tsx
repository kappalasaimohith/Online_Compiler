import { python } from '@codemirror/lang-python';
import { javascript } from '@codemirror/lang-javascript';
import { go } from '@codemirror/lang-go';
import { php } from '@codemirror/lang-php';
import { cpp } from '@codemirror/lang-cpp';
import samplecode from './SampleCode';

export type LanguageName = 'c' | 'cpp' | 'java' | 'python' | 'javascript' | 'go' | 'php';

interface LanguageConfig {
  extension: typeof python;
  icon: string;
  fileExtension: string;
  judge0Id: number;
  label: string;
  sampleCode: string;
}

type Languages = Record<LanguageName, LanguageConfig>;

const languages: Languages = {
  c: { extension: cpp, icon: 'icons/cpp.svg', fileExtension: '.c', judge0Id: 50, label: 'C', sampleCode: samplecode.c },
  cpp: { extension: cpp, icon: 'icons/cpp.svg', fileExtension: '.cpp', judge0Id: 54, label: 'C++', sampleCode: samplecode.cpp },
  java: { extension: cpp, icon: 'icons/cpp.svg', fileExtension: '.java', judge0Id: 62, label: 'Java', sampleCode: samplecode.java },
  python: { extension: python, icon: 'icons/python.svg', fileExtension: '.py', judge0Id: 71, label: 'Python', sampleCode: samplecode.python },
  javascript: { extension: javascript, icon: 'icons/javascript.svg', fileExtension: '.js', judge0Id: 63, label: 'JavaScript (Node.js)', sampleCode: samplecode.javascript },
  go: { extension: go, icon: 'icons/Go.svg', fileExtension: '.go', judge0Id: 60, label: 'Go', sampleCode: samplecode.go },
  php: { extension: php, icon: 'icons/php.svg', fileExtension: '.php', judge0Id: 68, label: 'PHP', sampleCode: samplecode.php },
};

export default languages;
