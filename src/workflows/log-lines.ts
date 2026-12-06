import type { WorkflowEvidence } from "./port";

export type ConsoleLine = {
  id: string;
  step?: string;
  stream: "stdout" | "stderr";
  text: string;
  at_ms: number;
};

// CSI and OSC sequences. Output is shown as text; colour is not executed.
const ANSI =
  /\u001b\[[0-?]*[ -/]*[@-~]|\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)/g;

export function stripAnsi(text: string): string {
  return text.replace(ANSI, "");
}

type Open = { line: ConsoleLine; carriage: boolean };

/** Turns ordered log evidence into lines; `\r` overwrites the open line. */
export class LogLines {
  private readonly lines: ConsoleLine[] = [];
  private readonly open = new Map<string, Open>();
  private lastSequence = 0;

  /** Appends evidence beyond what was already read; earlier rows are ignored. */
  read(rows: readonly WorkflowEvidence[]): readonly ConsoleLine[] {
    for (const row of rows) {
      if (row.sequence <= this.lastSequence) continue;
      this.lastSequence = row.sequence;
      if (row.data.kind !== "log") continue;
      this.feed(row, row.data);
    }
    return this.lines;
  }

  private feed(
    row: WorkflowEvidence,
    data: Extract<WorkflowEvidence["data"], { kind: "log" }>,
  ): void {
    const key = `${data.step ?? ""}\u0000${data.stream}`;
    const text = stripAnsi(data.text);
    for (const part of text.split(/(\r\n|\r|\n)/)) {
      if (part === "") continue;
      if (part === "\n" || part === "\r\n") {
        this.open.delete(key);
      } else if (part === "\r") {
        const current = this.open.get(key);
        if (current) current.carriage = true;
      } else {
        let current = this.open.get(key);
        if (!current || current.carriage) {
          if (current?.carriage) current.line.text = "";
          else {
            current = {
              carriage: false,
              line: {
                id: `${row.sequence}:${this.lines.length}`,
                step: data.step,
                stream: data.stream,
                text: "",
                at_ms: row.at_ms,
              },
            };
            this.lines.push(current.line);
            this.open.set(key, current);
          }
          current.carriage = false;
        }
        current.line.text += part;
      }
    }
  }
}
