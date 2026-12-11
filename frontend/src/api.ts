export type ApiError = {
  code: string;
  message: string;
  details: Array<{ field: string | null; message: string }>;
};

export type Session = {
  username: string;
  display_name: string;
  email: string;
  designation: string;
  phone_number: string;
  is_dbgi_admin: boolean;
  // A DBGI admin who approves discounts above the admin limit.
  is_owner?: boolean;
  // A superadmin: sees the Owner approvals page (read-only) and Django Admin.
  is_superuser?: boolean;
  // For the owner: prices waiting for his approval.
  owner_waiting_count?: number;
  is_debug: boolean;
  // Portal settings the forms follow.
  form_rules?: {
    street_address_required: boolean;
    competitor_items_required: boolean;
    unlisted_product_minimum_value: string;
  };
  one_working_day_ends?: string;
  end_user_field_help_available: boolean;
  show_end_user_field_help: boolean;
  csrf_token: string;
};

export type RegistrationListItem = {
  id: number;
  reference: string;
  project_title: string;
  company_name: string;
  end_user_name: string;
  end_user_id: number | null;
  end_user_status: string | null;
  end_user_status_label: string | null;
  status: string;
  status_label: string;
  project_status: string | null;
  project_status_label: string;
  // Partners: won_by_you, awarded_to_other, or awarded instead of won. Use it for color and help text.
  project_status_view?: string | null;
  price_status: string;
  price_status_label: string;
  total_requested_value: string;
  bid_date: string;
  age_days: number;
  needs_review: boolean;
  // DBGI admins only: what waits for them on this deal, most urgent first.
  needs_action?: string[];
  // DBGI admins only: who won the linked project, and which project the deal belongs to.
  won_by_company_name?: string | null;
  project_name?: string | null;
  opportunity_id?: number | null;
  created_at: string;
  version: number;
};

// DBGI admins only: the deals of one project, or the deals not linked to a project yet.
export type RegistrationGroup = {
  opportunity_id: number | null;
  project_name: string | null;
  end_user_name: string | null;
  project_status: string | null;
  project_status_label: string | null;
  won_by_company_name: string | null;
  needs_action_count: number;
  items: RegistrationListItem[];
};

export type RegistrationPage = {
  items: RegistrationListItem[];
  // With groupByProject the deals come in groups and total counts the projects.
  groups?: RegistrationGroup[];
  total: number;
  needs_action_total?: number;
  page: number;
  page_size: number;
  grand_total: string;
};

export type ProductOption = {
  id: number;
  code: string;
  name: string;
  category: string;
  currency: string;
  list_price: string;
};

export type EndUser = {
  id: number;
  official_name: string;
  acronym: string;
  full_address: string;
  government_branch: string;
  organization_type: string;
  sector: string;
  region: string;
  province: string;
  city_municipality: string;
  street_address: string;
  postal_code: string;
  philgeps_reference: string;
  source_url: string;
  status: string;
  status_label: string;
};

export type EndUserCreatePayload = Omit<
  EndUser,
  "id" | "full_address" | "status" | "status_label"
>;

export type CompetitorItem = {
  id?: number;
  brand: string;
  item_name: string;
  bid_price: string;
  remarks: string;
};

export type CompetitorModelOption = {
  brand: string;
  item_name: string;
};

export type GeographicArea = {
  code: string;
  name: string;
  level: "region" | "province" | "city_municipality" | "barangay";
  area_type: string;
  postal_code: string;
};

export type GeographicDataset = {
  version: string;
  source_url: string;
  imported_at: string;
};

export type EndUserClassificationOption = {
  name: string;
  status: "pending" | "approved" | "rejected";
};

export type RequestedItem = {
  id?: number;
  product_id: number | null;
  product_code?: string | null;
  product_name?: string | null;
  non_catalog_name: string;
  display_name?: string;
  quantity: number;
  requested_unit_price: string;
  currency?: string;
  list_unit_price?: string;
  price_basis?: string;
  price_basis_label?: string;
  price_captured_at?: string;
  requested_discount_percent?: string | null;
  requested_total?: string;
  approved_unit_price?: string | null;
  justification: string;
  // A typed-in product DBGI's supplier cannot provide.
  supply_declined?: boolean;
  supply_decline_reason?: string;
};

export type Attachment = {
  id: number;
  original_name: string;
  description: string;
  uploaded_at: string;
  download_url: string;
};

export type RegistrationEvent = {
  id: number;
  event_type: string;
  details: string;
  actor_name: string;
  created_at: string;
  changes: Array<{
    label: string;
    previous: string;
    current: string;
  }>;
};

export type RegistrationNotification = {
  id: number;
  registration_id: number;
  registration_reference: string;
  event_type: string;
  event_type_label: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
};

export type NotificationPage = {
  items: RegistrationNotification[];
  total: number;
  unread_count: number;
  page: number;
  page_size: number;
};

export type SentEmail = {
  id: number;
  created_at: string;
  recipient_username: string;
  recipient_name: string;
  company_name: string;
  email_address: string;
  registration_id: number;
  registration_reference: string;
  subject: string;
  body: string;
  status: string;
  status_label: string;
  error: string;
  is_real_address: boolean;
};

export type SentEmailPage = {
  items: SentEmail[];
  total: number;
  page: number;
  page_size: number;
};

export type MatchingSuggestion = {
  id: number;
  outcome: string;
  outcome_label: string;
  confidence: string;
  confidence_label: string;
  score: number;
  supporting_factors: string[];
  conflicting_factors: string[];
  rule_version: string;
  candidate_scope_id: number | null;
  candidate_scope_label: string | null;
  created_at: string;
};

export type OpportunityScope = {
  id: number;
  opportunity_id: number;
  opportunity_title: string;
  name: string;
  scope_type: string;
  label: string;
};

export type RankingEntry = {
  rank: number;
  is_tied: boolean;
  tie_decided?: boolean;
  tie_reason?: string | null;
  registration_id: number;
  reference: string;
  company_name: string;
  project_title: string;
  original_submitted_at: string;
};

export type OpportunityRanking = {
  opportunity_id: number;
  opportunity_title: string;
  end_user_name: string;
  scope_id: number;
  scope_name: string;
  scope_type: string;
  participant_count: number;
  entries: RankingEntry[];
};

export type OpportunityRankingPage = {
  items: OpportunityRanking[];
  total: number;
  page: number;
  page_size: number;
  dbgi_orders_ties?: boolean;
};

export type OutcomeReport = {
  id: number;
  outcome: "won" | "lost" | "cancelled";
  outcome_label: string;
  note: string;
  status: "pending" | "confirmed" | "rejected";
  status_label: string;
  reported_by_name: string;
  created_at: string;
  decided_by_name: string | null;
  decided_at: string | null;
  decision_note: string;
  award_notice_name?: string;
  award_notice_url?: string | null;
  certificates_done_at?: string | null;
};

export type CloseReason =
  | "another_company_won"
  | "project_cancelled"
  | "stopped_pursuing"
  | "disqualified"
  | "other";

export type OtherOpenDeal = {
  id: number;
  reference: string;
  company_name: string;
  status_label: string;
  version: number;
};

export type RegistrationDetail = RegistrationListItem & {
  end_user_address: string;
  bid_date: string;
  delivery_date: string;
  contact_person: string;
  contact_designation: string;
  contact_email: string;
  contact_number: string;
  evidence_description: string;
  evidence_url: string;
  evidence_sharing_confirmed: boolean;
  can_edit: boolean;
  can_close: boolean;
  can_reopen?: boolean;
  close_reason_label?: string | null;
  closed_at?: string | null;
  // DBGI only: a confirmed Won report whose certificates are not marked issued yet.
  certificates_due_report_id?: number | null;
  // DBGI only, on a Won project: other companies' deals still open.
  other_open_deals?: OtherOpenDeal[];
  // DBGI only: another company won this deal's project, so the deal only needs closing.
  lost_to_winner?: boolean;
  can_report_outcome: boolean;
  can_reprice?: boolean;
  outcome_reports: OutcomeReport[];
  competitor_items: CompetitorItem[];
  items: RequestedItem[];
  attachments: Attachment[];
  events: RegistrationEvent[];
  opportunity_scope_id: number | null;
  opportunity_scope_label: string | null;
  matching_suggestion: MatchingSuggestion | null;
  category_approvals: CategoryApproval[];
  can_split?: boolean;
  repeat_orders?: RepeatOrder[];
  repeat_order_choices?: RepeatOrderChoice[];
  repeat_order_valid_days?: number;
  opportunity_id?: number | null;
  can_change_project_status?: boolean;
  hold_limit_days?: number;
};

export type RepeatOrder = {
  id: number;
  status: string;
  status_label: string;
  requested_by: string;
  requested_at: string;
  note: string;
  noa_name: string;
  noa_url: string;
  ntp_name: string;
  ntp_url: string;
  lines: {
    product_name: string;
    quantity: number;
    approved_unit_price: string;
    line_total: string;
  }[];
  total: string;
  can_decide: boolean;
  decision_reason: string;
  decided_by: string | null;
  decided_at: string | null;
  valid_until?: string | null;
};

export type RepeatOrderChoice = {
  item_id: number;
  product_name: string;
  approved_unit_price: string;
  valid_until: string | null;
};

export type MergePreviewRow = {
  registration_id: number;
  reference: string;
  company_name: string;
  original_submitted_at: string;
  current_project: string;
  current_rank: number;
};

export type MergePreview = {
  rows: MergePreviewRow[];
  deals_moving: number;
  decided_prices: number;
  same_end_user: boolean;
  target_project_status: string;
};

export type CategoryApproval = {
  id: number;
  category: string;
  status: string;
  status_label: string;
  rationale: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  valid_until: string | null;
  version: number;
  can_request_renewal?: boolean;
  pending_renewal_id?: number | null;
  pending_renewal_reason?: string | null;
  last_renewal?: string | null;
  item_ids?: number[];
  can_decide?: boolean;
  rank_text?: string | null;
  project_prices?: {
    rank: string;
    company: string;
    reference: string;
    product: string;
    price: string;
  }[];
  price_warnings?: string[];
  renewal_extension_days: number;
  // DBGI only.
  price_valid_days?: number | null;
  discount_limit_percent?: string | null;
  is_owner?: boolean;
  item_costs?: {
    item_id: number;
    landed_cost: string | null;
    list_price: string | null;
  }[];
  proposed_status_label?: string | null;
  proposed_by_name?: string | null;
};

export type OwnerApproval = {
  approval_id: number;
  version: number;
  proposed_status: string;
  registration_id: number;
  reference: string;
  company_name: string;
  project_title: string;
  bid_date: string;
  category: string;
  proposed_status_label: string;
  proposed_by_name: string | null;
  rationale: string;
  waiting_since: string | null;
  // Set when another company won the project: still listed, but no decision is needed.
  not_needed_reason?: string | null;
  items: {
    item_id: number;
    name: string;
    quantity: number;
    list_price: string | null;
    requested_price: string;
    proposed_price: string | null;
    discount_percent: string | null;
    landed_cost: string | null;
  }[];
};

type OverviewDeal = {
  registration_id: number;
  reference: string;
  company_name: string;
  project_title: string;
};

// The owner's overview: what needs him, the month so far, and what is coming or stuck.
export type OwnerOverview = {
  today: string;
  waiting_for_owner: number;
  month: {
    label: string;
    new_deals: number;
    new_deals_last_month: number;
    won: number;
    won_value: string;
    won_last_month: number;
    won_value_last_month: string;
    lost_or_cancelled: number;
    lost_or_cancelled_last_month: number;
    pipeline_value: string;
    pipeline_deals: number;
  };
  upcoming_days: number;
  upcoming_bids: (OverviewDeal & {
    bid_date: string;
    price_decided: boolean;
  })[];
  upcoming_more: number;
  stuck: (OverviewDeal & { reason: string })[];
  recent_wins: (OverviewDeal & {
    won_on: string | null;
    value: string;
    certificates_issued: boolean;
  })[];
  top_partners: { company_name: string; deals: number; value: string }[];
  quarter_label: string;
  win_rate: { won: number; lost: number; percent: string | null };
  average_discount: { this_month: string | null; last_month: string | null };
  thin_margins: (OverviewDeal & {
    product: string;
    approved_price: string;
    landed_cost: string;
    margin_percent: string;
  })[];
  thin_margins_more: number;
  thin_margin_percent: string;
  ending_days: number;
  prices_ending: (OverviewDeal & {
    category: string;
    valid_until: string;
    bid_date: string;
  })[];
  prices_ending_more: number;
};

export function getOwnerOverview(signal?: AbortSignal) {
  return request<OwnerOverview>("/api/v1/owner/overview", signal);
}

export function getOwnerApprovals(signal?: AbortSignal) {
  return request<OwnerApproval[]>("/api/v1/review/owner-approvals", signal);
}

export type RegistrationPayload = {
  version?: number;
  request_repricing?: boolean;
  end_user_id: number;
  project_title: string;
  bid_date: string;
  delivery_date: string;
  contact_person: string;
  contact_designation: string;
  contact_email: string;
  contact_number: string;
  evidence_description: string;
  evidence_url: string;
  evidence_sharing_confirmed: boolean;
  competitor_items: Omit<CompetitorItem, "id">[];
  items: Array<
    Omit<RequestedItem, "id" | "product_code" | "product_name" | "display_name">
  >;
};

export type RegistrationTestPreset = {
  id: number;
  name: string;
  description: string;
  payload: RegistrationPayload;
  created_by_name: string;
  updated_at: string;
};

export class RequestError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: ApiError["details"];

  constructor(
    message: string,
    status: number,
    code = "request_failed",
    details: ApiError["details"] = [],
  ) {
    super(message);
    this.name = "RequestError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function requestError(response: Response, body: ApiError | null) {
  return new RequestError(
    body?.message ?? "The request could not be completed.",
    response.status,
    body?.code,
    body?.details,
  );
}

function redirectToLogin() {
  const next = encodeURIComponent(
    window.location.pathname + window.location.search,
  );
  window.location.assign(`/accounts/login/?next=${next}`);
}

async function request<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { credentials: "same-origin", signal });
  if (response.status === 401) {
    redirectToLogin();
    throw new RequestError("Sign in to continue.", 401);
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ApiError | null;
    throw requestError(response, body);
  }
  return response.json() as Promise<T>;
}

async function mutation<T>(
  url: string,
  method: "POST" | "PUT" | "DELETE",
  csrfToken: string,
  body?: BodyInit,
  contentType?: string,
): Promise<T> {
  const headers: HeadersInit = { "X-CSRFToken": csrfToken };
  if (contentType) headers["Content-Type"] = contentType;
  const response = await fetch(url, {
    method,
    credentials: "same-origin",
    headers,
    body,
  });
  if (response.status === 401) {
    redirectToLogin();
    throw new RequestError("Sign in to continue.", 401);
  }
  if (!response.ok) {
    const result = (await response.json().catch(() => null)) as ApiError | null;
    throw requestError(response, result);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export function getSession(signal?: AbortSignal) {
  return request<Session>("/api/v1/session", signal);
}

export function logoutSession(csrfToken: string) {
  return mutation<void>("/api/v1/session/logout", "POST", csrfToken);
}

export function updateEndUserFieldHelpPreference(
  showEndUserFieldHelp: boolean,
  csrfToken: string,
) {
  return mutation<{ show_end_user_field_help: boolean }>(
    "/api/v1/session/preferences/end-user-field-help",
    "PUT",
    csrfToken,
    JSON.stringify({ show_end_user_field_help: showEndUserFieldHelp }),
    "application/json",
  );
}

export function getRegistrationTestPresets(signal?: AbortSignal) {
  return request<RegistrationTestPreset[]>(
    "/api/v1/development/registration-test-presets",
    signal,
  );
}

export function createRegistrationTestPreset(
  name: string,
  description: string,
  payload: RegistrationPayload,
  csrfToken: string,
) {
  return mutation<RegistrationTestPreset>(
    "/api/v1/development/registration-test-presets",
    "POST",
    csrfToken,
    JSON.stringify({ name, description, payload }),
    "application/json",
  );
}

export function updateRegistrationTestPreset(
  id: number,
  name: string,
  description: string,
  payload: RegistrationPayload,
  csrfToken: string,
) {
  return mutation<RegistrationTestPreset>(
    `/api/v1/development/registration-test-presets/${id}`,
    "PUT",
    csrfToken,
    JSON.stringify({ name, description, payload }),
    "application/json",
  );
}

export function deleteRegistrationTestPreset(id: number, csrfToken: string) {
  return mutation<void>(
    `/api/v1/development/registration-test-presets/${id}`,
    "DELETE",
    csrfToken,
  );
}

export function getRegistrations(
  page: number,
  pageSize: number,
  search: string,
  sort: string,
  projectStatus: string,
  registrationStatus: string,
  needsAction: boolean,
  groupByProject: boolean,
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({
    page: String(page + 1),
    page_size: String(pageSize),
    search,
    sort,
  });
  if (needsAction) params.set("needs_action", "true");
  if (groupByProject) params.set("group_by_project", "true");
  if (projectStatus) params.set("project_status", projectStatus);
  if (registrationStatus) params.set("registration_status", registrationStatus);
  return request<RegistrationPage>(`/api/v1/registrations?${params}`, signal);
}

export function getRegistration(id: number, signal?: AbortSignal) {
  return request<RegistrationDetail>(`/api/v1/registrations/${id}`, signal);
}

export function getNotifications(
  page: number,
  pageSize: number,
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({
    page: String(page + 1),
    page_size: String(pageSize),
  });
  return request<NotificationPage>(`/api/v1/notifications?${params}`, signal);
}

export function getSentEmails(
  page: number,
  pageSize: number,
  search: string,
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({
    page: String(page + 1),
    page_size: String(pageSize),
  });
  if (search.trim()) params.set("search", search.trim());
  return request<SentEmailPage>(`/api/v1/review/sent-emails?${params}`, signal);
}

export function markNotificationRead(id: number, csrfToken: string) {
  return mutation<RegistrationNotification>(
    `/api/v1/notifications/${id}/read`,
    "POST",
    csrfToken,
  );
}

export function getProducts(signal?: AbortSignal) {
  return request<ProductOption[]>("/api/v1/products", signal);
}

export function getCompetitorBrands(signal?: AbortSignal) {
  return request<string[]>("/api/v1/competitor-brands", signal);
}

export function getCompetitorModels(signal?: AbortSignal) {
  return request<CompetitorModelOption[]>("/api/v1/competitor-models", signal);
}

export function getEndUsers(signal?: AbortSignal) {
  return request<EndUser[]>("/api/v1/end-users", signal);
}

export function getGeographicDataset(signal?: AbortSignal) {
  return request<GeographicDataset | null>(
    "/api/v1/geographic-dataset",
    signal,
  );
}

export function getEndUserClassifications(
  category: "organization_type" | "sector",
  signal?: AbortSignal,
) {
  return request<EndUserClassificationOption[]>(
    `/api/v1/end-user-classifications?category=${category}`,
    signal,
  );
}

export function getGeographicAreas(
  level: GeographicArea["level"],
  filters: {
    region_code?: string;
    province_code?: string;
    city_municipality_code?: string;
  } = {},
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({ level });
  Object.entries(filters).forEach(([key, value]) => {
    if (value) params.set(key, value);
  });
  return request<GeographicArea[]>(
    `/api/v1/geographic-areas?${params}`,
    signal,
  );
}

export function createEndUser(
  payload: EndUserCreatePayload,
  csrfToken: string,
) {
  return mutation<EndUser>(
    "/api/v1/end-users",
    "POST",
    csrfToken,
    JSON.stringify(payload),
    "application/json",
  );
}

export function createRegistration(
  payload: RegistrationPayload,
  csrfToken: string,
) {
  return mutation<RegistrationListItem>(
    "/api/v1/registrations",
    "POST",
    csrfToken,
    JSON.stringify(payload),
    "application/json",
  );
}

export function updateRegistration(
  id: number,
  payload: RegistrationPayload,
  csrfToken: string,
) {
  return mutation<RegistrationListItem>(
    `/api/v1/registrations/${id}`,
    "PUT",
    csrfToken,
    JSON.stringify(payload),
    "application/json",
  );
}

export function uploadAttachment(
  registrationId: number,
  file: File,
  description: string,
  version: number,
  csrfToken: string,
) {
  const data = new FormData();
  data.append("file", file);
  const params = new URLSearchParams({
    description,
    version: String(version),
  });
  return mutation<Attachment>(
    `/api/v1/registrations/${registrationId}/attachments?${params}`,
    "POST",
    csrfToken,
    data,
  );
}

export function deleteAttachment(
  id: number,
  version: number,
  csrfToken: string,
) {
  const params = new URLSearchParams({ version: String(version) });
  return mutation<void>(
    `/api/v1/attachments/${id}?${params}`,
    "DELETE",
    csrfToken,
  );
}

export function finalizeRegistration(
  id: number,
  version: number,
  csrfToken: string,
) {
  return mutation<RegistrationListItem>(
    `/api/v1/registrations/${id}/finalize`,
    "POST",
    csrfToken,
    JSON.stringify({ version }),
    "application/json",
  );
}

export function getOpportunityScopes(signal?: AbortSignal) {
  return request<OpportunityScope[]>(
    "/api/v1/review/opportunity-scopes",
    signal,
  );
}

export function getOpportunityRankings(
  page: number,
  pageSize: number,
  search: string,
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({
    page: String(page + 1),
    page_size: String(pageSize),
  });
  if (search) params.set("search", search);
  return request<OpportunityRankingPage>(`/api/v1/rankings?${params}`, signal);
}

export function refreshMatchingSuggestion(
  registrationId: number,
  csrfToken: string,
) {
  return mutation<MatchingSuggestion>(
    `/api/v1/review/registrations/${registrationId}/suggestion`,
    "POST",
    csrfToken,
  );
}

export function reviewRegistration(
  registrationId: number,
  payload: {
    version: number;
    decision: "start_review" | "request_changes" | "confirm_match" | "reject";
    rationale: string;
    opportunity_scope_id?: number | null;
    create_new_opportunity?: boolean;
  },
  csrfToken: string,
) {
  return mutation<RegistrationDetail>(
    `/api/v1/review/registrations/${registrationId}/decision`,
    "POST",
    csrfToken,
    JSON.stringify(payload),
    "application/json",
  );
}

export function markCannotSupply(
  itemId: number,
  payload: { version: number; reason: string },
  csrfToken: string,
) {
  return mutation<RegistrationDetail>(
    `/api/v1/review/registration-items/${itemId}/cannot-supply`,
    "POST",
    csrfToken,
    JSON.stringify(payload),
    "application/json",
  );
}

export function addItemToCatalog(
  itemId: number,
  payload: {
    version: number;
    reason: string;
    product_id?: number;
    new_product?: {
      code: string;
      name: string;
      category: string;
      list_price: string;
      landed_cost: string;
    };
  },
  csrfToken: string,
) {
  return mutation<RegistrationDetail>(
    `/api/v1/review/registration-items/${itemId}/catalog`,
    "POST",
    csrfToken,
    JSON.stringify(payload),
    "application/json",
  );
}

export function decideRankingTie(
  scopeId: number,
  payload: { order: number[]; reason: string },
  csrfToken: string,
) {
  return mutation<{ id: number; decided_at: string }>(
    `/api/v1/review/opportunity-scopes/${scopeId}/tie-decision`,
    "POST",
    csrfToken,
    JSON.stringify(payload),
    "application/json",
  );
}

export function decideCategoryPrice(
  approvalId: number,
  payload: {
    version: number;
    status: string;
    rationale: string;
    valid_until: string | null;
    approved_prices: Record<string, string>;
    // Ticked after the portal showed a warning.
    rank_exception_confirmed?: boolean;
    below_cost_confirmed?: boolean;
  },
  csrfToken: string,
) {
  return mutation<CategoryApproval>(
    `/api/v1/review/category-approvals/${approvalId}/decision`,
    "POST",
    csrfToken,
    JSON.stringify(payload),
    "application/json",
  );
}

export function changeProjectStatus(
  opportunityId: number,
  payload: { status: string; reason: string },
  csrfToken: string,
) {
  return mutation<unknown>(
    `/api/v1/review/opportunities/${opportunityId}/project-status`,
    "POST",
    csrfToken,
    JSON.stringify(payload),
    "application/json",
  );
}

export function requestPriceRenewal(
  approvalId: number,
  reason: string,
  csrfToken: string,
) {
  return mutation<CategoryApproval>(
    `/api/v1/category-approvals/${approvalId}/renewals`,
    "POST",
    csrfToken,
    JSON.stringify({ reason }),
    "application/json",
  );
}

export function decidePriceRenewal(
  renewalId: number,
  payload: { approve: boolean; reason: string },
  csrfToken: string,
) {
  return mutation<CategoryApproval>(
    `/api/v1/review/renewals/${renewalId}/decision`,
    "POST",
    csrfToken,
    JSON.stringify(payload),
    "application/json",
  );
}

export function requestRepeatOrder(
  registrationId: number,
  payload: {
    noa: File;
    ntp: File;
    lines: { item_id: number; quantity: number }[];
    note: string;
  },
  csrfToken: string,
) {
  const data = new FormData();
  data.append("noa", payload.noa);
  data.append("ntp", payload.ntp);
  data.append("lines", JSON.stringify(payload.lines));
  data.append("letters_confirmed", "true");
  data.append("note", payload.note);
  return mutation<RepeatOrder>(
    `/api/v1/registrations/${registrationId}/repeat-orders`,
    "POST",
    csrfToken,
    data,
  );
}

export function decideRepeatOrder(
  repeatOrderId: number,
  payload: { accept: boolean; reason: string },
  csrfToken: string,
) {
  return mutation<RepeatOrder>(
    `/api/v1/review/repeat-orders/${repeatOrderId}/decision`,
    "POST",
    csrfToken,
    JSON.stringify(payload),
    "application/json",
  );
}

export function getMergePreview(
  scopeId: number,
  targetScopeId: number,
  signal?: AbortSignal,
) {
  return request<MergePreview>(
    `/api/v1/review/opportunity-scopes/${scopeId}/merge-preview?target_scope_id=${targetScopeId}`,
    signal,
  );
}

export function mergeProject(
  scopeId: number,
  payload: {
    target_scope_id: number;
    reason: string;
    price_action: "keep" | "review";
    order: number[];
  },
  csrfToken: string,
) {
  return mutation<{ id: number; decided_at: string }>(
    `/api/v1/review/opportunity-scopes/${scopeId}/merge`,
    "POST",
    csrfToken,
    JSON.stringify(payload),
    "application/json",
  );
}

export function splitRegistration(
  registrationId: number,
  payload: {
    item_ids: number[];
    target_scope_id: number | null;
    new_lot_name: string;
    reason: string;
    price_action: "keep" | "review";
  },
  csrfToken: string,
) {
  return mutation<{ id: number; reference: string }>(
    `/api/v1/review/registrations/${registrationId}/split`,
    "POST",
    csrfToken,
    JSON.stringify(payload),
    "application/json",
  );
}

export function repriceRegistration(
  registrationId: number,
  payload: { version: number; reason: string },
  csrfToken: string,
) {
  return mutation<RegistrationDetail>(
    `/api/v1/review/registrations/${registrationId}/reprice`,
    "POST",
    csrfToken,
    JSON.stringify(payload),
    "application/json",
  );
}

// The company closes its own deal, or DBGI closes it for the company.
export function closeRegistration(
  registrationId: number,
  payload: { version: number; reason: CloseReason; note: string },
  csrfToken: string,
) {
  return mutation<RegistrationDetail>(
    `/api/v1/registrations/${registrationId}/close`,
    "POST",
    csrfToken,
    JSON.stringify(payload),
    "application/json",
  );
}

export function reopenRegistration(
  registrationId: number,
  payload: { version: number; reason: string },
  csrfToken: string,
) {
  return mutation<RegistrationDetail>(
    `/api/v1/review/registrations/${registrationId}/reopen`,
    "POST",
    csrfToken,
    JSON.stringify(payload),
    "application/json",
  );
}

export function markCertificatesIssued(reportId: number, csrfToken: string) {
  return mutation<RegistrationDetail>(
    `/api/v1/review/outcome-reports/${reportId}/certificates-issued`,
    "POST",
    csrfToken,
  );
}

// A Won report needs the Notice of Award file.
export function reportProjectOutcome(
  registrationId: number,
  payload: {
    outcome: OutcomeReport["outcome"];
    note: string;
    awardNotice?: File | null;
  },
  csrfToken: string,
) {
  const data = new FormData();
  data.append("outcome", payload.outcome);
  data.append("note", payload.note);
  if (payload.awardNotice) data.append("award_notice", payload.awardNotice);
  return mutation<RegistrationDetail>(
    `/api/v1/registrations/${registrationId}/outcome-reports`,
    "POST",
    csrfToken,
    data,
  );
}

export function decideOutcomeReport(
  reportId: number,
  payload: { confirm: boolean; note: string },
  csrfToken: string,
) {
  return mutation<RegistrationDetail>(
    `/api/v1/review/outcome-reports/${reportId}/decision`,
    "POST",
    csrfToken,
    JSON.stringify(payload),
    "application/json",
  );
}
