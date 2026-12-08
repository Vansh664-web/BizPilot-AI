import { useState, useCallback } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { ai } from '@/lib/ai-service';

type Message = { role: 'user' | 'assistant'; content: string };

export function AIAssistantPanel() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const sendMessage = useCallback(async (text: string) => {
    if (!text.trim()) return;
    setMessages((prev) => [...prev, { role: 'user', content: text }]);
    setInput('');
    setLoading(true);

    try {
      const response = await ai.ask(text);
      setMessages((prev) => [...prev, { role: 'assistant', content: response.answer }]);

      const insights = await ai.analyze();
      if (insights.length > 0) {
        insights.forEach((insight) => {
          setMessages((prev) => [...prev, {
            role: 'assistant',
            content: `🤖 AI Analyst: ${insight.title} — ${insight.description}`
          }]);
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error';
      setMessages((prev) => [...prev, { role: 'assistant', content: `Error: ${msg}` }]);
      toast.error('AI Assistant error', { description: msg });
    } finally {
      setLoading(false);
    }
  }, []);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      sendMessage(input);
      e.preventDefault();
    }
  }, [input, sendMessage]);

  return (
    <Card className="h-full min-h-[400px]">
      <CardHeader>
        <CardTitle>AI Business Manager</CardTitle>
      </CardHeader>

      <CardContent className="flex flex-col h-full">
        <div className="flex-1 overflow-y-auto space-y-2 p-2">
          {messages.map((msg, i) => (
            <div
              key={i}
              className={msg.role === 'user'
                ? 'self-end bg-primary/20 text-primary-2 p-2 rounded-md max-w-70'
                : 'self-start bg-card text-muted-foreground p-2 rounded-md max-w-70'}
            >
              {msg.content}
            </div>
          ))}

          {loading && (
            <div className="self-start bg-card text-muted-foreground p-2 rounded-md max-w-70 animate-pulse">
              <div className="h-3 w-2 rounded-mb bg-current/40 mb-1" />
              <div className="h-3 w-2 rounded-mb bg-current/40 mb-1" />
              <div className="h-3 w-3 rounded-mb bg-current/40 mb-1" />
            </div>
          )}

          <div className="p-2 border-t border-border/70">
            <Input
              placeholder="Ask about profit, expenses, products, payments..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={loading}
              className="flex-1"
              aria-label="Ask AI business question"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => sendMessage(input)}
              disabled={!input.trim() || loading}
              className="w-10 h-10 flex items-center justify-center"
              aria-label="Send"
            >
              ←
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}