import { useRef, type ChangeEvent, type FormEvent, type KeyboardEvent } from "react";
import { ArrowUp } from "lucide-react";

import { Button } from "../../components/ui/button";
import { Textarea } from "../../components/ui/textarea";

export interface ChatComposerProps {
  value: string;
  isPending: boolean;
  disabled?: boolean;
  onChange: (value: string) => void;
  onSubmit: () => void;
}

export function ChatComposer({ value, isPending, disabled = false, onChange, onSubmit }: ChatComposerProps) {
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const updateValue = (event: ChangeEvent<HTMLTextAreaElement>): void => {
    const input = event.currentTarget;
    onChange(input.value);
    input.style.height = "auto";
    input.style.height = `${String(Math.min(input.scrollHeight, 132))}px`;
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      onSubmit();
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    onSubmit();
  };

  return (
    <form onSubmit={handleSubmit} className="flex items-end gap-2 rounded-card border border-border-strong bg-bg px-3 py-2 focus-within:ring-2 focus-within:ring-[var(--focus-ring)]">
      <Textarea
        ref={inputRef}
        aria-label="Message"
        placeholder="Message"
        value={value}
        maxLength={12000}
        rows={1}
        onChange={updateValue}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        className="max-h-[132px] min-h-10 resize-none border-0 bg-transparent px-0 py-2 focus-visible:ring-0"
      />
      <Button type="submit" variant="primary" size="primary" disabled={!value.trim() || isPending || disabled} aria-label="Send message">
        <ArrowUp size={18} strokeWidth={1.5} aria-hidden="true" />
      </Button>
    </form>
  );
}
