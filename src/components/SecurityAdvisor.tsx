import React, { useState, useEffect, useRef } from 'react';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { Send, Terminal, Bot, Key, Eye, EyeOff, AlertCircle, RefreshCw, Trash2, HelpCircle, Shield, CheckCircle } from 'lucide-react';

interface Endpoint {
  id: string;
  name: string;
  type: 'vpn' | 'admin' | 'rdp';
  mfaStatus: 'disabled' | 'enforced';
  riskLevel: 'Critical' | 'Safe';
  endpointUrl: string;
}

interface CloudNode {
  id: string;
  name: string;
  type: 's3' | 'mongodb' | 'postgres';
  publicAccess: boolean;
  encrypted: boolean;
  recordsCount: string;
}

interface ApiConfig {
  oauthEnforced: boolean;
  domainCheckingEnabled: boolean;
  rateLimitingEnabled: boolean;
}

interface APISecret {
  id: string;
  file: string;
  type: string;
  valueMasked: string;
  status: 'exposed' | 'vaulted';
  riskLevel: 'Critical' | 'Safe';
}

interface SecurityAdvisorProps {
  endpoints: Endpoint[];
  nodes: CloudNode[];
  apiConfig: ApiConfig;
  secrets: APISecret[];
  bviScore: number;
}

interface Message {
  role: 'user' | 'model';
  text: string;
  timestamp: string;
}

export const SecurityAdvisor: React.FC<SecurityAdvisorProps> = ({
  endpoints,
  nodes,
  apiConfig,
  secrets,
  bviScore,
}) => {
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [isKeySaved, setIsKeySaved] = useState(false);
  const [inputMessage, setInputMessage] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Load API key on mount
  useEffect(() => {
    const savedKey = localStorage.getItem('gemini_api_key');
    if (savedKey) {
      setApiKey(savedKey);
      setIsKeySaved(true);
      
      // Seed welcome message
      setMessages([
        {
          role: 'model',
          text: `**System Diagnostics Complete.** Hello! I am your CyberShield AI Advisor. I have mapped your environment configuration. 

Your current **Breach Vulnerability Index (BVI) is ${bviScore.toFixed(0)}%**. 

How can I help you analyze, mitigate, or understand these security posture issues today?`,
          timestamp: new Date().toLocaleTimeString(),
        },
      ]);
    } else {
      setMessages([
        {
          role: 'model',
          text: `👋 Welcome to the CyberShield AI Advisor! 

To get started, please **enter your Gemini API key** in the configuration panel above. Your key will be securely saved locally in your browser's \`localStorage\` and will not be sent to any server other than Google's Gemini API endpoints.`,
          timestamp: new Date().toLocaleTimeString(),
        },
      ]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Scroll to bottom when messages update
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleSaveKey = (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKey.trim()) return;

    localStorage.setItem('gemini_api_key', apiKey.trim());
    setIsKeySaved(true);
    setErrorMsg(null);
    
    setMessages((prev) => [
      ...prev,
      {
        role: 'model',
        text: `🔐 **Gemini API Key Saved Successfully.** I am now connected to the Gemini model. How can I help you audit your zero-trust architecture?`,
        timestamp: new Date().toLocaleTimeString(),
      },
    ]);
  };

  const handleClearKey = () => {
    localStorage.removeItem('gemini_api_key');
    setApiKey('');
    setIsKeySaved(false);
    setMessages([
      {
        role: 'model',
        text: `👋 Gemini API Key cleared. Please provide a new key in the settings panel above to re-activate the AI advisor interface.`,
        timestamp: new Date().toLocaleTimeString(),
      },
    ]);
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const userText = inputMessage.trim();
    if (!userText || isLoading) return;

    if (!isKeySaved || !apiKey.trim()) {
      setErrorMsg('API Key is required to send messages. Please configure and save your key first.');
      return;
    }

    // Add user message
    const timestamp = new Date().toLocaleTimeString();
    setMessages((prev) => [...prev, { role: 'user', text: userText, timestamp }]);
    setInputMessage('');
    setIsLoading(true);
    setErrorMsg(null);

    try {
      const genAI = new GoogleGenerativeAI(apiKey.trim());
      
      // Choose gemini-2.5-flash as default, fallback to gemini-1.5-flash
      const model = genAI.getGenerativeModel({
        model: 'gemini-2.5-flash',
      });

      // Construct dynamic system context based on current dashboard states
      const systemContext = `You are the CyberShield AI Security Advisor, an expert Zero-Trust security engineer auditing this enterprise's network perimeter and data storage systems.

Here is the current security state of the user's dashboard:
- **Breach Vulnerability Index (BVI)**: ${bviScore.toFixed(1)}% (Target is 0.0%)

Vulnerability Metrics Details:
1. **Identity Access Gateways (Citrix VPN, AD Console, Corp RDP)**:
${endpoints.map(ep => `   - ${ep.name} (${ep.endpointUrl}): MFA Status = [${ep.mfaStatus}], Risk Severity = [${ep.riskLevel}]`).join('\n')}

2. **Cloud & Database Storage (AWS S3, MongoDB, PostgreSQL)**:
${nodes.map(node => `   - ${node.name} (${node.recordsCount}): Isolated in Private Subnet = [${!node.publicAccess}], Encrypted (AES-256) = [${node.encrypted}]`).join('\n')}

3. **API Configurations & Rules**:
   - OAuth Enforcement: [${apiConfig.oauthEnforced ? 'ENABLED' : 'DISABLED'}]
   - Domain White-listing Checks: [${apiConfig.domainCheckingEnabled ? 'ENABLED' : 'DISABLED'}]
   - Public Signup API Rate Limiting: [${apiConfig.rateLimitingEnabled ? 'ENABLED' : 'DISABLED'}]

4. **Hardcoded Secrets & Code Integrity Scanner**:
${secrets.map(sec => `   - File: \`${sec.file}\` | Secret Type: ${sec.type} | Masked String: \`${sec.valueMasked}\` | Status = [${sec.status}], Risk Level = [${sec.riskLevel}]`).join('\n')}

Guidelines for your responses:
- Keep answers professional, educational, concise, and focused on security engineering principles.
- Use markdown formatting (bullet points, bold text, code blocks) to make information readable.
- If asked about vulnerabilities, refer specifically to the metrics details above (e.g. mention the S3 bucket or Citrix gateway by name if they are vulnerable).
- Discuss real-world contextual references if asked: Change Healthcare (Citrix VPN with no MFA), National Public Data (exposed database backups), Canvas LMS (weak onboarding validation bypass).
- When a remediation is applied in the dashboard, the user's state variables change. You can see this dynamically updated in the context above! Praise the user if they've reduced the BVI score to 0%.`;

      // Build chat history formatted for Gemini SDK
      // Note: System instructions are passed separately or pre-pended for general models
      const formattedHistory = messages.map(msg => ({
        role: msg.role,
        parts: [{ text: msg.text }],
      }));

      // Prepend system prompt to seed context
      const chat = model.startChat({
        history: [
          {
            role: 'user',
            parts: [{ text: `SYSTEM INITIALIZATION INSTRUCTIONS:\n${systemContext}\n\nAcknowledge system mapping.` }],
          },
          {
            role: 'model',
            parts: [{ text: 'Understood. System security posture mapping loaded. I am ready to advise on zero-trust remediations, BVI status, and corporate perimeter hardening.' }],
          },
          ...formattedHistory,
        ],
      });

      const result = await chat.sendMessage(userText);
      const replyText = result.response.text();

      setMessages((prev) => [
        ...prev,
        {
          role: 'model',
          text: replyText,
          timestamp: new Date().toLocaleTimeString(),
        },
      ]);
    } catch (err: any) {
      console.error('Gemini API Error:', err);
      setErrorMsg(
        err.message || 
        'Failed to connect to the Gemini API. Please make sure your API key is correct and you have internet access.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const loadSuggestion = (question: string) => {
    setInputMessage(question);
  };

  const suggestions = [
    'Assess our current BVI risk factors and prioritize mitigations.',
    'Explain the Change Healthcare breach and how it relates to our Citrix VPN gateway.',
    'Why is it dangerous to leave our database public even if we think it is obscure?',
    'What happens during an IDOR parameter bypass attack on our signup API?',
  ];

  return (
    <div className="space-y-6 animate-fadeIn font-sans">
      {/* Top Welcome / API Key Panel */}
      <div className="p-6 rounded-2xl bg-slate-800/40 border border-slate-700/50 backdrop-blur-md relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-sky-500/5 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none"></div>
        
        <div className="relative z-10 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
              <Bot className="w-6 h-6 text-sky-400" />
              Security AI Advisor Settings
            </h2>
            <p className="text-slate-400 text-xs max-w-2xl leading-relaxed">
              Connect the zero-trust advisory model. Input your Gemini API key below to enable real-time risk intelligence, threat landscape breakdowns, and direct remediation code generation.
            </p>
          </div>

          {/* API Key Form */}
          <div className="w-full lg:w-auto shrink-0">
            {isKeySaved ? (
              <div className="bg-slate-900 border border-slate-800 p-3 rounded-xl flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
                  <div>
                    <div className="text-2xs uppercase tracking-wider text-slate-500 font-bold">Connection Status</div>
                    <div className="text-xs text-emerald-400 font-semibold font-mono">Gemini API Active</div>
                  </div>
                </div>
                <button
                  onClick={handleClearKey}
                  className="p-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 text-xs font-bold transition-all"
                >
                  Clear Key
                </button>
              </div>
            ) : (
              <form onSubmit={handleSaveKey} className="flex gap-2 w-full lg:w-[420px]">
                <div className="relative flex-1">
                  <Key className="absolute left-3 top-3 w-4 h-4 text-slate-500" />
                  <input
                    type={showKey ? 'text' : 'password'}
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder="Enter Gemini API Key..."
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-9 pr-9 py-2.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-sky-500/50 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey(!showKey)}
                    className="absolute right-3 top-3 text-slate-500 hover:text-slate-350 transition-colors"
                  >
                    {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <button
                  type="submit"
                  disabled={!apiKey.trim()}
                  className="px-4 py-2.5 bg-sky-500 hover:bg-sky-600 active:scale-95 disabled:opacity-50 disabled:scale-100 text-slate-950 font-bold text-xs rounded-lg transition-all"
                >
                  Activate AI
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Main Chat Terminal Interface */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        
        {/* Chat Logs Area (Left 8 Columns) */}
        <div className="lg:col-span-8 flex flex-col rounded-2xl border border-slate-800 bg-slate-950 overflow-hidden min-h-[480px] max-h-[600px]">
          {/* Chat Header */}
          <div className="bg-slate-900 px-5 py-4 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-sky-400" />
              <span className="text-xs uppercase font-bold tracking-wider text-slate-300 font-mono">
                Advisor Terminal v1.0
              </span>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setMessages([])}
                className="p-1.5 rounded hover:bg-slate-800 text-slate-500 hover:text-slate-305 transition-all"
                title="Clear Chat Logs"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages Output */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4 font-mono scroll-smooth">
            {messages.map((msg, index) => {
              const isUser = msg.role === 'user';
              return (
                <div key={index} className={`flex gap-3.5 max-w-3xl ${isUser ? 'ml-auto flex-row-reverse' : ''}`}>
                  {/* Avatar Icon */}
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
                    isUser
                      ? 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400'
                      : 'bg-sky-500/10 border-sky-500/20 text-sky-400'
                  }`}>
                    {isUser ? <Shield className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                  </div>
                  
                  {/* Message Bubble */}
                  <div className="space-y-1">
                    <div className={`text-2xs text-slate-500 ${isUser ? 'text-right' : ''}`}>
                      {isUser ? 'Security Engineer' : 'CyberShield Advisor'} • {msg.timestamp}
                    </div>
                    <div className={`p-4 rounded-xl text-xs leading-relaxed border select-text ${
                      isUser
                        ? 'bg-indigo-950/20 border-indigo-500/20 text-indigo-200'
                        : 'bg-slate-900/50 border-slate-800/80 text-slate-300'
                    }`}>
                      {/* Very basic markdown renderer for replies */}
                      <p className="whitespace-pre-wrap">
                        {msg.text.split('\n\n').map((paragraph, pIdx) => {
                          return (
                            <span key={pIdx} className="block mb-2 last:mb-0">
                              {paragraph.split('**').map((part, bIdx) => {
                                // Simple bold format
                                return bIdx % 2 === 1 ? (
                                  <strong key={bIdx} className="text-sky-400 font-bold">{part}</strong>
                                ) : (
                                  // Simple backtick code format
                                  part.split('`').map((subpart, cIdx) => {
                                    return cIdx % 2 === 1 ? (
                                      <code key={cIdx} className="bg-slate-800 px-1.5 py-0.5 rounded text-rose-300 font-semibold">{subpart}</code>
                                    ) : subpart;
                                  })
                                );
                              })}
                            </span>
                          );
                        })}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}

            {isLoading && (
              <div className="flex gap-3.5 max-w-xl">
                <div className="w-8 h-8 rounded-lg bg-sky-500/10 border border-sky-500/20 text-sky-400 flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4" />
                </div>
                <div className="space-y-1">
                  <div className="text-2xs text-slate-500">CyberShield Advisor • Analyzing...</div>
                  <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-850 text-xs text-sky-400 flex items-center gap-2">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Processing posture metrics and generating advisory report...</span>
                  </div>
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="p-4 rounded-xl bg-rose-950/30 border border-rose-500/20 text-xs text-rose-400 flex items-start gap-2.5 font-mono">
                <AlertCircle className="w-4.5 h-4.5 shrink-0 text-rose-500" />
                <div>
                  <span className="font-bold uppercase block mb-1">Advisor Engine Error</span>
                  <p>{errorMsg}</p>
                </div>
              </div>
            )}
            
            <div ref={messagesEndRef} />
          </div>

          {/* Form Chat Input */}
          <form onSubmit={handleSendMessage} className="bg-slate-900 border-t border-slate-800 p-4 flex gap-3">
            <input
              type="text"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              disabled={isLoading}
              placeholder={isKeySaved ? "Ask the AI security advisor about your architecture..." : "Please configure your Gemini API Key first..."}
              className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-4 py-3 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-sky-500/50 transition-colors disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!inputMessage.trim() || isLoading}
              className="px-4.5 py-3 rounded-lg bg-sky-500 hover:bg-sky-600 active:scale-95 text-slate-950 text-xs font-bold transition-all disabled:opacity-50 disabled:scale-100 flex items-center justify-center"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>

        {/* Suggestion & System Context Sidebar (Right 4 Columns) */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          {/* Quick-Click Suggestions */}
          <div className="p-5 rounded-2xl border border-slate-800 bg-slate-900/30 space-y-4">
            <h3 className="text-xs uppercase font-bold tracking-wider text-slate-400 flex items-center gap-1.5">
              <HelpCircle className="w-4.5 h-4.5 text-sky-400" />
              Suggested Queries
            </h3>
            <div className="space-y-2.5">
              {suggestions.map((s, idx) => (
                <button
                  key={idx}
                  onClick={() => loadSuggestion(s)}
                  className="w-full text-left p-3 rounded-xl bg-slate-900/40 hover:bg-slate-800/40 border border-slate-800/80 hover:border-slate-700 text-xs text-slate-400 hover:text-slate-200 transition-all font-mono leading-relaxed"
                >
                  &gt; {s}
                </button>
              ))}
            </div>
          </div>

          {/* AI Advisor Architecture Mapping Summary */}
          <div className="p-5 rounded-2xl border border-slate-800 bg-slate-900/30 space-y-4 flex-1">
            <h3 className="text-xs uppercase font-bold tracking-wider text-slate-400 flex items-center gap-1.5">
              <Shield className="w-4.5 h-4.5 text-emerald-400" />
              Real-time Posture Metrics
            </h3>
            
            <div className="space-y-3 font-mono text-2xs text-slate-400">
              <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-850 flex justify-between">
                <span>Total BVI Score:</span>
                <span className={`font-bold ${bviScore > 65 ? 'text-rose-400' : bviScore > 20 ? 'text-amber-400' : 'text-emerald-400'}`}>
                  {bviScore.toFixed(1)}%
                </span>
              </div>

              <div className="space-y-1.5">
                <span className="text-slate-500 uppercase text-3xs font-bold block mt-1">Identity Gateways</span>
                {endpoints.map((ep) => (
                  <div key={ep.id} className="flex justify-between border-b border-slate-800/40 pb-1">
                    <span className="truncate max-w-[140px]">{ep.name}:</span>
                    <span className={ep.mfaStatus === 'enforced' ? 'text-emerald-400' : 'text-rose-400 animate-pulse'}>
                      {ep.mfaStatus === 'enforced' ? 'MFA-Active' : 'No-MFA'}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                <span className="text-slate-500 uppercase text-3xs font-bold block mt-1">Cloud Databases</span>
                {nodes.map((node) => (
                  <div key={node.id} className="flex justify-between border-b border-slate-800/40 pb-1">
                    <span className="truncate max-w-[140px]">{node.name}:</span>
                    <span className={node.publicAccess || !node.encrypted ? 'text-rose-400 animate-pulse' : 'text-emerald-400'}>
                      {node.publicAccess ? 'Public-WAN' : !node.encrypted ? 'Unencrypted' : 'Secure-VPC'}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                <span className="text-slate-500 uppercase text-3xs font-bold block mt-1">Scanned Secrets</span>
                {secrets.map((sec) => (
                  <div key={sec.id} className="flex justify-between border-b border-slate-800/40 pb-1">
                    <span className="truncate max-w-[140px]">{sec.file}:</span>
                    <span className={sec.status === 'vaulted' ? 'text-emerald-400' : 'text-rose-400 animate-pulse'}>
                      {sec.status === 'vaulted' ? 'Vaulted' : 'Exposed'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
