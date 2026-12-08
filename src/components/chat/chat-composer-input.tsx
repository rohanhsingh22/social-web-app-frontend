import { useLayoutEffect, useRef, type ReactNode } from "react";
import { Smile } from "lucide-react";
import { baseKeymap } from "prosemirror-commands";
import { closeHistory, history, redo, undo } from "prosemirror-history";
import { keymap } from "prosemirror-keymap";
import { Slice } from "prosemirror-model";
import { EditorState, Plugin, Selection } from "prosemirror-state";
import { EditorView } from "prosemirror-view";
import "prosemirror-view/style/prosemirror.css";
import { Button } from "@/components/ui/button";
import type { ChatEmote } from "@/lib/chat-emotes";
import { CHAT_MESSAGE_MAX_LENGTH, chatMessageLength } from "@/lib/chat-message";
import { cn } from "@/lib/utils";
import { chatDraftContent, chatDraftSchema, limitChatDraftContent } from "./chat-draft";
import { ChatEmotePicker } from "./chat-emote-picker";
import { VoiceComposer, type VoiceComposerOptions } from "./voice-composer";

function draftState(value: string) {
  const doc = chatDraftSchema.node("doc", null, [chatDraftSchema.node("paragraph", null, chatDraftContent(value))]);
  return EditorState.create({
    doc,
    selection: Selection.atEnd(doc),
    plugins: [
      history(),
      keymap({ "Mod-z": undo, "Shift-Mod-z": redo, "Mod-y": redo }),
      keymap(baseKeymap),
      new Plugin({
        filterTransaction: (transaction) =>
          !transaction.docChanged || chatMessageLength(transaction.doc.textContent) <= CHAT_MESSAGE_MAX_LENGTH,
      }),
    ],
  });
}

type ComposerProps = {
  value: string;
  onValueChange: (value: string) => void;
  disabled?: boolean;
  "aria-label": string;
  "aria-describedby"?: string;
  placeholder: string;
  variant?: "outline" | "plain";
  className?: string;
  sendOnEnter?: boolean;
  actions?: ReactNode;
  voice?: VoiceComposerOptions & { scopeId?: string };
};

export function ChatComposerInput(props: ComposerProps) {
  const { value, disabled, className, actions, variant = "outline" } = props;
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<EditorView>(null);
  const pickedEmote = useRef<ChatEmote | null>(null);
  const current = useRef(props);

  useLayoutEffect(() => { current.current = props; });

  useLayoutEffect(() => {
    if (!host.current) return;
    const view = new EditorView(host.current, {
      state: draftState(current.current.value),
      editable: () => !current.current.disabled,
      dispatchTransaction(transaction) {
        const previous = view.state.doc.textContent;
        view.updateState(view.state.apply(transaction));
        const next = view.state.doc.textContent;
        if (previous !== next) current.current.onValueChange(next);
      },
      handleKeyDown(view, event) {
        if (event.key !== "Enter" || event.isComposing || view.composing || current.current.disabled) return false;
        if (current.current.sendOnEnter && !event.shiftKey) {
          event.preventDefault();
          view.dom.closest("form")?.requestSubmit();
        } else {
          view.dispatch(view.state.tr.insertText("\n"));
        }
        return true;
      },
      handlePaste(view, event) {
        const text = event.clipboardData?.getData("text/plain");
        if (text === undefined) return false;
        if (text) {
          const content = chatDraftContent(text.replace(/\r\n?/g, "\n"));
          const { doc, selection } = view.state;
          const remaining = CHAT_MESSAGE_MAX_LENGTH - chatMessageLength(doc.textContent)
            + chatMessageLength(doc.textBetween(selection.from, selection.to));
          const fitted = limitChatDraftContent(content, remaining);
          if (fitted.size) view.dispatch(view.state.tr.replaceSelection(new Slice(fitted, 0, 0)));
        }
        return true;
      },
    });
    editor.current = view;
    return () => {
      editor.current = null;
      view.destroy();
    };
  }, []);

  useLayoutEffect(() => {
    const view = editor.current;
    if (!view) return;
    if (view.state.doc.textContent !== value) view.updateState(draftState(value));

    view.setProps({ attributes: {
      role: "textbox",
      "aria-multiline": "true",
      "aria-label": props["aria-label"],
      ...(props["aria-describedby"] && { "aria-describedby": props["aria-describedby"] }),
      "aria-disabled": String(Boolean(disabled)),
      "aria-placeholder": props.placeholder,
      "data-placeholder": value ? "" : props.placeholder,
      tabindex: disabled ? "-1" : "0",
      class: cn(
        "relative block min-h-9 min-w-0 w-full overflow-y-auto whitespace-pre-wrap break-words px-2.5 py-2 text-base leading-5 text-ink outline-none sm:text-sm",
        "before:pointer-events-none before:absolute before:inset-x-2.5 before:text-ink-subtle before:content-[attr(data-placeholder)] aria-disabled:cursor-not-allowed aria-disabled:opacity-50",
        variant === "outline" && "rounded-lg border border-line-strong bg-surface focus-visible:border-[var(--ring)]",
        actions && "min-h-11 max-h-28 px-4 pt-3 pb-2 before:inset-x-4",
        className,
      ),
    } });
  });

  const emotePicker = (
    <ChatEmotePicker
      trigger={(
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className={cn("shrink-0", actions && "-ms-2.5 pointer-coarse:-ms-3.5")}
          aria-label="Insert emote"
          title="Insert emote"
          disabled={disabled}
        >
          <Smile className="size-4" aria-hidden />
        </Button>
      )}
      onPick={(emote) => { pickedEmote.current = emote; }}
      onCloseAutoFocus={(event) => {
        const emote = pickedEmote.current;
        pickedEmote.current = null;
        const view = editor.current;
        if (!view || !view.editable || !emote) return;

        event.preventDefault();
        const transaction = "glyph" in emote
          ? view.state.tr.insertText(emote.glyph)
          : view.state.tr.replaceSelectionWith(chatDraftSchema.nodes.emote.create({ id: emote.id }));
        view.dispatch(closeHistory(transaction).scrollIntoView());
        view.focus();
      }}
    />
  );
  const field = <div ref={host} className="min-w-0 flex-1" />;

  const renderToolbar = (voiceTrigger?: ReactNode, voicePreview?: ReactNode) => (
    <>

      {voicePreview}
      <div className="flex items-center justify-between gap-2 px-4 pb-2">
        <div className="flex items-center">
          {emotePicker}
          {voiceTrigger}
        </div>
        <div className="flex items-center gap-2">{actions}</div>
      </div>
    </>
  );

  if (props.voice) {
    return (
      <>
        {field}
        <VoiceComposer key={props.voice.scopeId} disabled={props.voice.disabled} onSend={props.voice.onSend}>
          {renderToolbar}
        </VoiceComposer>
      </>
    );
  }

  return actions ? <>{field}{renderToolbar()}</> : <>{emotePicker}{field}</>;
}
