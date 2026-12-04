import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import App from "./App";

const session = {
  username: "dealer-a",
  display_name: "Dealer A",
  email: "dealer-a@example.invalid",
  designation: "Product Specialist",
  phone_number: "09170000000",
  is_dbgi_admin: false,
  is_debug: true,
  end_user_field_help_available: true,
  show_end_user_field_help: true,
  csrf_token: "test-token",
};

// The notification bell asks for the unread count once the portal opens, so mocks that answer requests in
// order need this response right after the session.
function unreadResponse(unread: number) {
  return new Response(
    JSON.stringify({
      items: [],
      total: unread,
      unread_count: unread,
      page: 1,
      page_size: 1,
    }),
    { status: 200 },
  );
}

beforeEach(() => {
  window.history.pushState({}, "", "/");
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("App", () => {
  it("renders the registration list returned by the API", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify(session), { status: 200 }),
        )
        .mockResolvedValueOnce(unreadResponse(0))
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              items: [
                {
                  id: 1,
                  reference: "DBGI-000001",
                  project_title: "Municipal printer project",
                  company_name: "North Dealer",
                  end_user_name: "Sample municipality",
                  status: "submitted",
                  status_label: "Submitted",
                  needs_review: false,
                  created_at: "2026-10-19T01:00:00Z",
                  version: 1,
                },
              ],
              total: 1,
              page: 1,
              page_size: 25,
            }),
            { status: 200 },
          ),
        ),
    );

    render(<App />);

    expect(
      await screen.findByText(
        "Municipal printer project",
        {},
        { timeout: 5000 },
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("DBGI-000001")).toBeInTheDocument();
    expect(
      screen.getByText(/^Build: \d{4}-\d{2}-\d{2} \d{2}:\d{2}$/),
    ).toBeInTheDocument();
  });

  it("groups a DBGI admin's deals by project and remembers the display settings", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        const body = url.includes("/notifications")
          ? { items: [], total: 0, unread_count: 0, page: 1, page_size: 1 }
          : url.includes("/api/v1/session")
            ? { ...session, username: "admin-a", is_dbgi_admin: true }
            : {
                items: [],
                groups: [
                  {
                    opportunity_id: 7,
                    project_name: "Provincial printers",
                    end_user_name: "Sample province",
                    project_status: "won",
                    project_status_label: "Won",
                    won_by_company_name: "North Dealer",
                    needs_action_count: 1,
                    items: [
                      {
                        id: 2,
                        reference: "DBGI-000002",
                        project_title: "Provincial printer project",
                        company_name: "South Dealer",
                        end_user_name: "Sample province",
                        status: "eligible_matched",
                        status_label: "Registered",
                        price_status: "approved",
                        price_status_label: "Approved",
                        total_requested_value: "1500.00",
                        bid_date: "2026-12-01",
                        age_days: 3,
                        needs_review: false,
                        needs_action: ["Close this deal"],
                        created_at: "2026-10-19T01:00:00Z",
                        version: 1,
                      },
                    ],
                  },
                ],
                total: 1,
                needs_action_total: 3,
                page: 1,
                page_size: 25,
                grand_total: "1500.00",
              };
        return Promise.resolve(
          new Response(JSON.stringify(body), { status: 200 }),
        );
      }),
    );

    render(<App />);

    expect(
      await screen.findByRole(
        "heading",
        { name: "Provincial printers" },
        { timeout: 5000 },
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Won by North Dealer")).toBeInTheDocument();
    expect(screen.getByText("1 need action")).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: /^Close this deal/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "Needs action legend" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Needs action (3)" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Text size" }));
    await user.click(screen.getByRole("menuitem", { name: "Large" }));
    const saved = JSON.parse(
      localStorage.getItem("dbgi-registration-grid:admin-a") ?? "{}",
    );
    expect(saved.textSize).toBe("large");
    expect(saved.density).toBe("standard");
    localStorage.removeItem("dbgi-registration-grid:admin-a");
  });

  it("only asks to close a deal whose project another company won", async () => {
    window.history.pushState({}, "", "/registrations/1/");
    const detail = {
      id: 1,
      reference: "DBGI-000001",
      project_title: "Municipal printer project",
      company_name: "North Dealer",
      end_user_name: "Sample municipality",
      status: "submitted",
      status_label: "Submitted",
      needs_review: false,
      created_at: "2026-10-19T01:00:00Z",
      version: 1,
      end_user_address: "",
      bid_date: "2026-12-01",
      delivery_date: "2026-12-15",
      contact_person: "A",
      contact_designation: "B",
      contact_email: "a@example.invalid",
      contact_number: "09170000000",
      evidence_description: "Proof",
      evidence_url: "",
      evidence_sharing_confirmed: true,
      can_edit: false,
      can_close: true,
      can_report_outcome: false,
      lost_to_winner: true,
      outcome_reports: [],
      competitor_items: [],
      items: [],
      attachments: [],
      events: [],
      opportunity_scope_id: null,
      opportunity_scope_label: null,
      matching_suggestion: null,
      category_approvals: [
        {
          id: 5,
          category: "Laser Printers",
          status: "pending",
          status_label: "Pending",
          valid_until: null,
          reviewed_by: null,
          rationale: "",
          can_decide: true,
        },
      ],
    };
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        const body = url.includes("/notifications")
          ? { items: [], total: 0, unread_count: 0, page: 1, page_size: 1 }
          : url.endsWith("/registrations/1")
            ? detail
            : url.includes("/api/v1/session")
              ? { ...session, is_dbgi_admin: true }
              : [];
        return Promise.resolve(
          new Response(JSON.stringify(body), { status: 200 }),
        );
      }),
    );

    render(<App />);

    expect(
      await screen.findByText(
        /Another company won this project/,
        {},
        { timeout: 5000 },
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText("Price waiting")).not.toBeInTheDocument();
    expect(
      screen.queryByText("Registration needs your review"),
    ).not.toBeInTheDocument();
  });

  it("tells a DBGI admin why a deal needs another review and what changed", async () => {
    window.history.pushState({}, "", "/registrations/1/");
    const detail = {
      id: 1,
      reference: "DBGI-000001",
      project_title: "Municipal printer project",
      company_name: "North Dealer",
      end_user_name: "Sample municipality",
      status: "review_required",
      status_label: "Review required after edit",
      needs_review: true,
      created_at: "2026-10-19T01:00:00Z",
      version: 8,
      end_user_address: "",
      bid_date: "2026-12-01",
      delivery_date: "2026-12-15",
      contact_person: "A",
      contact_designation: "B",
      contact_email: "a@example.invalid",
      contact_number: "09170000000",
      evidence_description: "Proof",
      evidence_url: "",
      evidence_sharing_confirmed: true,
      can_edit: false,
      can_close: false,
      can_report_outcome: false,
      outcome_reports: [],
      competitor_items: [],
      items: [],
      attachments: [],
      events: [
        {
          id: 9,
          event_type: "Company edit",
          details: "Company changed: Requested products.",
          actor_name: "North Partner",
          created_at: "2026-12-03T02:00:00Z",
          changes: [
            {
              label: "Registration status",
              previous: "registered",
              current: "review required after edit",
            },
            {
              label: "Requested product M1820W: Quantity",
              previous: "5",
              current: "10",
            },
          ],
        },
      ],
      opportunity_scope_id: null,
      opportunity_scope_label: null,
      matching_suggestion: {
        id: 4,
        outcome: "clarify",
        outcome_label: "Request clarification",
        confidence: "medium",
        confidence_label: "Medium",
        score: 75,
        supporting_factors: [],
        conflicting_factors: [
          "2 opportunity scopes scored identically (75), so the match cannot be decided automatically:" +
            String.fromCharCode(10) +
            "Printers | Whole opportunity (Won)" +
            String.fromCharCode(10) +
            "Printers 2 | Lot 1 (Upcoming)",
        ],
        rule_version: "matching-v2",
        candidate_scope_id: null,
        candidate_scope_label: null,
        created_at: "2026-12-03T02:00:00Z",
      },
      category_approvals: [],
    };
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        const body = url.includes("/notifications")
          ? { items: [], total: 0, unread_count: 0, page: 1, page_size: 1 }
          : url.endsWith("/registrations/1")
            ? detail
            : url.includes("/api/v1/session")
              ? { ...session, is_dbgi_admin: true }
              : [];
        return Promise.resolve(
          new Response(JSON.stringify(body), { status: 200 }),
        );
      }),
    );

    render(<App />);

    expect(
      await screen.findByText(
        "Why this needs another review",
        {},
        { timeout: 5000 },
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/changed this deal after DBGI confirmed it/),
    ).toBeInTheDocument();
    // A tied score names the projects it tied between.
    expect(
      screen.getByText("No single project to compare with:"),
    ).toBeInTheDocument();
    // Each project is its own line with its status beside it.
    expect(
      screen.getByText("Printers | Whole opportunity"),
    ).toBeInTheDocument();
    expect(screen.getByText("Printers 2 | Lot 1")).toBeInTheDocument();
    expect(screen.getByText("Won")).toBeInTheDocument();
    expect(screen.getByText("Upcoming")).toBeInTheDocument();
    // Only the field that changed is listed: the old value crossed out, the new one highlighted.
    expect(
      screen.getByText(/Requested product M1820W: Quantity:/),
    ).toBeInTheDocument();
    const panel = screen
      .getByText("Why this needs another review")
      .closest(".MuiAlert-root") as HTMLElement;
    expect(within(panel).getByText("5")).toHaveStyle(
      "text-decoration: line-through",
    );
    expect(within(panel).getByText("10")).toHaveStyle("font-weight: 700");
  });

  it("renders a useful page for an unknown route", async () => {
    window.history.pushState({}, "", "/missing-page/");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(session), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    render(<App />);

    expect(
      await screen.findByRole("heading", { name: "Page not found" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Go to registrations" }),
    ).toHaveAttribute("href", "/");
  });

  it("offers three ways to open the Help guide", async () => {
    window.history.pushState({}, "", "/missing-page/");
    const openWindow = vi.fn();
    vi.stubGlobal("open", openWindow);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(session), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );
    const user = userEvent.setup();

    render(<App />);

    await user.click(
      await screen.findByRole("button", { name: "Account menu" }),
    );
    expect(
      screen.getByRole("menuitem", { name: "Open Help here" }),
    ).toHaveAttribute("href", "/help/");
    expect(
      screen.getByRole("menuitem", { name: "Open Help in a new tab" }),
    ).toHaveAttribute("target", "_blank");

    await user.click(
      screen.getByRole("menuitem", { name: "Open Help in a new window" }),
    );
    expect(openWindow).toHaveBeenCalledWith(
      "/help/?standalone=1",
      "dbgi-help-guide",
      "popup=yes,width=900,height=900,resizable=yes,scrollbars=yes",
    );
  });

  it("shows a distraction-free guide in the separate-window view", async () => {
    window.history.pushState({}, "", "/help/?standalone=1");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(session), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    render(<App />);

    expect(
      await screen.findByRole("heading", { name: "Help and user guide" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("banner")).not.toBeInTheDocument();
    expect(screen.queryByRole("contentinfo")).not.toBeInTheDocument();
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "View registrations" }),
    ).not.toBeInTheDocument();
  });

  it("shows the unread notification count on the bell", async () => {
    window.history.pushState({}, "", "/missing-page/");
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify(session), { status: 200 }),
        )
        .mockResolvedValueOnce(unreadResponse(3)),
    );

    render(<App />);

    expect(
      await screen.findByRole("link", { name: "Notifications, 3 unread" }),
    ).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
  });

  it("marks a price renewal that waits for a DBGI admin", async () => {
    window.history.pushState({}, "", "/registrations/1/");
    const detail = {
      id: 1,
      reference: "DBGI-000001",
      project_title: "Municipal printer project",
      company_name: "North Dealer",
      end_user_name: "Sample municipality",
      status: "eligible_matched",
      status_label: "Registered",
      needs_review: false,
      created_at: "2026-10-19T01:00:00Z",
      version: 1,
      end_user_address: "",
      bid_date: "2026-12-01",
      delivery_date: "2026-12-15",
      contact_person: "A",
      contact_designation: "B",
      contact_email: "a@example.invalid",
      contact_number: "09170000000",
      evidence_description: "Proof",
      evidence_url: "",
      evidence_sharing_confirmed: true,
      can_edit: false,
      can_close: false,
      can_report_outcome: false,
      outcome_reports: [],
      competitor_items: [],
      items: [],
      attachments: [],
      events: [],
      opportunity_scope_id: null,
      opportunity_scope_label: null,
      matching_suggestion: null,
      category_approvals: [
        {
          id: 5,
          category: "Laser Printers",
          status: "approved",
          status_label: "Approved",
          valid_until: "2027-01-01",
          reviewed_by: "DBGI Practice",
          rationale: "Approved",
          can_decide: true,
          pending_renewal_id: 9,
          pending_renewal_reason: "The bid was moved.",
        },
      ],
    };
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        const body = url.includes("/notifications")
          ? { items: [], total: 0, unread_count: 0, page: 1, page_size: 1 }
          : url.endsWith("/registrations/1")
            ? detail
            : url.includes("/api/v1/session")
              ? { ...session, is_dbgi_admin: true }
              : [];
        return Promise.resolve(
          new Response(JSON.stringify(body), { status: 200 }),
        );
      }),
    );

    render(<App />);

    expect(
      await screen.findByText(
        "1 renewal needs your decision",
        {},
        { timeout: 5000 },
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Renewal requested")).toBeInTheDocument();
  });

  it("marks a price, an outcome report and a repeat order that wait for DBGI", async () => {
    window.history.pushState({}, "", "/registrations/1/");
    const detail = {
      id: 1,
      reference: "DBGI-000001",
      project_title: "Municipal printer project",
      company_name: "North Dealer",
      end_user_name: "Sample municipality",
      status: "submitted",
      status_label: "Submitted",
      needs_review: false,
      created_at: "2026-10-19T01:00:00Z",
      version: 1,
      end_user_address: "",
      bid_date: "2026-12-01",
      delivery_date: "2026-12-15",
      contact_person: "A",
      contact_designation: "B",
      contact_email: "a@example.invalid",
      contact_number: "09170000000",
      evidence_description: "Proof",
      evidence_url: "",
      evidence_sharing_confirmed: true,
      can_edit: false,
      can_close: false,
      can_report_outcome: false,
      outcome_reports: [
        {
          id: 3,
          outcome: "lost",
          outcome_label: "Lost",
          note: "Another bidder won.",
          status: "pending",
          status_label: "Waiting for DBGI",
          reported_by_name: "North Partner",
          created_at: "2026-12-02T01:00:00Z",
          decided_by_name: null,
          decided_at: null,
          decision_note: "",
        },
      ],
      competitor_items: [],
      items: [],
      attachments: [],
      events: [],
      opportunity_scope_id: null,
      opportunity_scope_label: null,
      matching_suggestion: null,
      category_approvals: [
        {
          id: 5,
          category: "Laser Printers",
          status: "pending",
          status_label: "Pending",
          valid_until: null,
          reviewed_by: null,
          rationale: "",
          can_decide: true,
        },
      ],
      repeat_orders: [
        {
          id: 8,
          status: "pending",
          status_label: "Waiting for DBGI",
          requested_by: "North Partner",
          requested_at: "2026-12-02T02:00:00Z",
          note: "",
          noa_name: "noa.pdf",
          noa_url: "/a",
          ntp_name: "ntp.pdf",
          ntp_url: "/b",
          lines: [],
          total: "0",
          can_decide: true,
          decision_reason: "",
          decided_by: null,
          decided_at: null,
        },
      ],
    };
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        const body = url.includes("/notifications")
          ? { items: [], total: 0, unread_count: 0, page: 1, page_size: 1 }
          : url.endsWith("/registrations/1")
            ? detail
            : url.includes("/api/v1/session")
              ? { ...session, is_dbgi_admin: true }
              : [];
        return Promise.resolve(
          new Response(JSON.stringify(body), { status: 200 }),
        );
      }),
    );

    render(<App />);

    expect(
      await screen.findByText(
        "1 price needs your decision",
        {},
        { timeout: 5000 },
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Registration needs your review"),
    ).toBeInTheDocument();
    expect(screen.getByText("Price waiting")).toBeInTheDocument();
    expect(
      screen.getByText("Outcome report needs your decision"),
    ).toBeInTheDocument();
    expect(screen.getByText("Repeat order requested")).toBeInTheDocument();
  });

  it("renders the current user's notification inbox", async () => {
    window.history.pushState({}, "", "/notifications/");
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify(session), { status: 200 }),
        )
        .mockResolvedValueOnce(unreadResponse(1))
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              items: [
                {
                  id: 7,
                  registration_id: 1,
                  registration_reference: "DBGI-000001",
                  event_type: "submission_confirmed",
                  event_type_label: "Submission confirmed",
                  title: "Submission confirmed",
                  message: "DBGI-000001 was submitted successfully.",
                  is_read: false,
                  created_at: "2026-10-21T07:00:00Z",
                },
              ],
              total: 1,
              unread_count: 1,
              page: 1,
              page_size: 25,
            }),
            { status: 200 },
          ),
        ),
    );

    render(<App />);

    expect(
      await screen.findByRole("heading", { name: "Notifications" }),
    ).toBeInTheDocument();
    expect(screen.getByText("DBGI-000001")).toBeInTheDocument();
    expect(screen.getByText("Unread")).toBeInTheDocument();
  });

  it("explains the post-submission procedure on the help page", async () => {
    window.history.pushState({}, "", "/help/");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(session), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    render(<App />);

    expect(
      await screen.findByRole("heading", {
        name: "Help and user guide",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Create your first registration"),
    ).toBeInTheDocument();
    expect(screen.getByText("How to use this guide")).toBeInTheDocument();
    expect(screen.getByText("Keep Help beside the portal")).toBeInTheDocument();
    expect(screen.getByText("Choose the End-user")).toBeInTheDocument();
    expect(screen.getByText("Submission confirmed")).toBeInTheDocument();
    expect(screen.getByText("Registration decision")).toBeInTheDocument();
    expect(screen.getByText("Price request decision")).toBeInTheDocument();
    expect(screen.getByText("If something goes wrong")).toBeInTheDocument();
    expect(
      screen.getByText("End-to-end practice scenarios"),
    ).toBeInTheDocument();
    expect(screen.getByText("Submit a new registration")).toBeInTheDocument();
    expect(
      screen.getByText("Correct a registration after DBGI requests changes"),
    ).toBeInTheDocument();
  });

  it("shows operational guidance to DBGI administrators", async () => {
    window.history.pushState({}, "", "/help/");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            ...session,
            is_dbgi_admin: true,
            is_debug: true,
            display_name: "DBGI Admin",
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        ),
      ),
    );

    render(<App />);

    expect(
      await screen.findByRole("heading", { name: "Help and user guide" }),
    ).toBeInTheDocument();
    expect(screen.getByText("DBGI administrator workflow")).toBeInTheDocument();
    expect(
      screen.getByText("Administrator daily checklist"),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(/does not link or create an opportunity/).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getByText("Link to an existing opportunity"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Create a new whole opportunity"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("How to make a pricing decision"),
    ).toBeInTheDocument();
    expect(screen.getByText("Approve category pricing")).toBeInTheDocument();
    expect(
      screen.getByText("Resolve a failed notification email"),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Create your first registration"),
    ).not.toBeInTheDocument();
  });
});
