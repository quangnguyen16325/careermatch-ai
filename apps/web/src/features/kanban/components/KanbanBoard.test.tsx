import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  KanbanBoard,
  KanbanCard,
  KanbanColumn,
  KanbanErrorState,
  KanbanViewToggle,
} from "./KanbanBoard";
import { nextKanbanLaneIndex } from "../applicationStatus";

describe("shared Kanban primitives", () => {
  it("keeps keyboard lane navigation within the available columns", () => {
    expect(nextKanbanLaneIndex(0, -1, 3)).toBe(0);
    expect(nextKanbanLaneIndex(1, 1, 3)).toBe(2);
    expect(nextKanbanLaneIndex(-1, 1, 3)).toBe(0);
    expect(nextKanbanLaneIndex(0, 1, 0)).toBe(-1);
  });

  it("exposes native drag affordance only when the consumer explicitly enables it", () => {
    const html = renderToStaticMarkup(
      <KanbanCard label="Movable application" draggable>Application</KanbanCard>,
    );
    expect(html).toContain('draggable="true"');
    expect(renderToStaticMarkup(<KanbanCard label="Read only">Application</KanbanCard>)).not.toContain('draggable="true"');
  });

  it("renders a named, keyboard-focusable board scroll region and lane semantics", () => {
    const html = renderToStaticMarkup(
      <KanbanBoard label="Applications" description="Applications grouped by status">
        <KanbanColumn id="submitted" label="Submitted" count={5} itemsCount={1}>
          <KanbanCard label="Application for Developer">Candidate card</KanbanCard>
        </KanbanColumn>
      </KanbanBoard>,
    );

    expect(html).toContain('aria-label="Applications"');
    expect(html).toContain('role="region"');
    expect(html).toContain('tabindex="0"');
    expect(html).toContain('aria-labelledby="kanban-lane-submitted-heading"');
    expect(html).toContain('aria-label="5 total"');
    expect(html).toContain('<article aria-label="Application for Developer"');
  });

  it("announces loading and presents an empty state per lane", () => {
    const loading = renderToStaticMarkup(
      <KanbanColumn id="reviewing" label="Reviewing" count={3} itemsCount={0} loading>
        {null}
      </KanbanColumn>,
    );
    const empty = renderToStaticMarkup(
      <KanbanColumn id="interview" label="Interview" count={0} itemsCount={0}>
        {null}
      </KanbanColumn>,
    );

    expect(loading).toContain('role="status"');
    expect(loading).toContain("Loading Reviewing");
    expect(empty).toContain("No applications in this lane.");
  });

  it("renders an alert and keyboard-operable retry control", () => {
    const retry = vi.fn();
    const html = renderToStaticMarkup(
      <KanbanErrorState message="Could not load this lane." onRetry={retry} />,
    );

    expect(html).toContain('role="alert"');
    expect(html).toContain("Could not load this lane.");
    expect(html).toContain(">Retry</button>");
  });

  it("exposes the selected list/kanban view accessibly", () => {
    const html = renderToStaticMarkup(
      <KanbanViewToggle value="kanban" onChange={() => undefined} />,
    );

    expect(html).toContain('aria-label="Application view"');
    expect(html).toMatch(/aria-pressed="true"[^>]*>Kanban view<\/button>/);
    expect(html).toMatch(/aria-pressed="false"[^>]*>List view<\/button>/);
  });
});
