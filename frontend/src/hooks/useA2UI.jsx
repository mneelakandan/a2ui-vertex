import { createContext, useContext, useRef, useState, useEffect, useCallback } from 'react';
import { A2UIDataModel, A2UISurfaceManager, A2UIProcessor } from '../lib/engine.js';

const Ctx = createContext(null);

export function A2UIProvider({ children }) {
  const dm  = useRef(new A2UIDataModel()).current;
  const sm  = useRef(new A2UISurfaceManager()).current;
  const proc= useRef(new A2UIProcessor(sm, dm)).current;
  const [surfaces, setSurfaces] = useState({});
  const [loading,  setLoading]  = useState(false);
  const [history,  setHistory]  = useState([]);   // [{role,content}]
  const [actionLog,setActionLog]= useState([]);

  useEffect(() => {
    return sm.subscribe(s => setSurfaces({ ...s }));
  }, [sm]);

  // ── Send message to Vertex AI backend ───────────────────────────────────────
  const sendMessage = useCallback(async (userText) => {
    setLoading(true);
    const newHistory = [...history, { role: 'user', content: userText }];
    setHistory(newHistory);

    try {
      const res = await fetch('/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userText, history }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      // Process all A2UI messages from the agent
      proc.processAll(data.messages || []);

      setHistory(h => [...h, { role: 'agent', content: data.text }]);
      return data;
    } catch (err) {
      const errMsg = `Error: ${err.message}`;
      setHistory(h => [...h, { role: 'agent', content: errMsg }]);
      return null;
    } finally {
      setLoading(false);
    }
  }, [history, proc]);

  // ── Dispatch an action (button click) back to backend ───────────────────────
  const dispatchAction = useCallback(async (action) => {
    const entry = { ...action, ts: Date.now() };
    setActionLog(l => [entry, ...l].slice(0, 8));

    // Get current data snapshot to send with action
    const surfaceData = dm.snapshot(action.surfaceId);
    try {
      await fetch('/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action_name: action.actionName,
          surface_id:  action.surfaceId,
          data:        surfaceData,
        }),
      });
    } catch (e) {
      console.warn('Action dispatch failed:', e);
    }
  }, [dm]);

  return (
    <Ctx.Provider value={{ dm, sm, proc, surfaces, loading, history, actionLog, sendMessage, dispatchAction }}>
      {children}
    </Ctx.Provider>
  );
}

export const useA2UI = () => {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useA2UI outside provider');
  return ctx;
};
