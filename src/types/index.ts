export type RoleCode = 'SUPER_ADMIN' | 'ADMIN' | 'USER'
export type TaskStatus = 'PENDING' | 'IN_PROGRESS' | 'DONE' | 'CANCELLED'
export type Priority = 'HIGH' | 'MEDIUM' | 'LOW'
export type Visibility = 'PRIVATE' | 'ORG' | 'PUBLIC'
export type PlanStatus = 'DRAFT' | 'READY' | 'EXECUTING' | 'EXECUTED' | 'FAILED' | 'REJECTED' | 'EXPIRED'
export type ConflictType = 'TIME_OVERLAP' | 'DEADLINE' | 'DEPENDENCY_MISSING' | 'DEPENDENCY_CYCLE' | 'RESOURCE'
export type ConflictResolution = 'RESCHEDULED' | 'DEPENDENCY_CHANGED' | 'IGNORED'
export type ConflictSeverity = 'BLOCKING' | 'WARNING'
export type ReminderChannel = 'IN_APP' | 'WECHAT_OFFICIAL_ACCOUNT' | 'EMAIL'
export type ReminderStatus = 'ACTIVE' | 'EXPIRED' | 'CANCELLED'
export type DeliveryStatus = 'PENDING' | 'SENDING' | 'SENT' | 'RETRYING' | 'DEGRADED' | 'FAILED' | 'READ'
export type AgentRunStatus = 'QUEUED' | 'RUNNING' | 'WAITING_USER' | 'SUCCEEDED' | 'FAILED' | 'CANCELLED'
export type IntentType = 'TASK_PLAN' | 'QUERY' | 'TASK_CHANGE' | 'REVIEW' | 'CHAT'
export type ProposalType = 'CREATE_TASKS' | 'UPDATE_TASK' | 'DELETE_TASK' | 'REPLAN' | 'CREATE_REMINDER'
export type ProposalStatus = 'PENDING_CONFIRMATION' | 'EXECUTED' | 'REJECTED' | 'EXPIRED'
export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH'
export type SessionStatus = 'ACTIVE' | 'CLOSED'
export type AgentScene = 'TASK_ASSISTANT'
export type NotificationType = 'TASK_REMINDER' | 'PLAN_READY' | 'ACTION_PROPOSED' | 'REPORT_READY' | 'SYSTEM'
export type RelatedResourceType = 'TASK' | 'PLAN' | 'REPORT' | 'ACTION_PROPOSAL' | 'SYSTEM'
export type ReportStatus = 'PENDING' | 'READY' | 'FAILED'
export type ReportPeriod = 'WEEKLY' | 'MONTHLY'
export type DataScopeType = 'SELF' | 'ORG' | 'ALL'
export type WechatChallengeStatus = 'PENDING' | 'SCANNED' | 'CONFIRMED' | 'EXPIRED'
export type FeedbackRating = 'UP' | 'DOWN'
export type ActivityAction = 'CREATED' | 'UPDATED' | 'STATUS_CHANGED' | 'SCHEDULE_CHANGED' | 'PROGRESS_CHANGED' | 'DELETED'
export type OperatorType = 'USER' | 'AGENT'
export type EnabledStatus = 'ENABLED' | 'DISABLED'
export type PromptVersionStatus = 'DRAFT' | 'PUBLISHED' | 'ROLLED_BACK'
export type CalendarView = 'DAY' | 'WEEK' | 'MONTH'
export type ExportStatus = 'PENDING' | 'READY' | 'FAILED'
export type ConfidenceLevel = 'HIGH' | 'MEDIUM' | 'LOW'
export type TaskSource = 'MANUAL' | 'AI_PLAN' | 'REPLAN'

export interface ApiEnvelope<T> { code: 'OK' | string; message: string; data: T; trace_id: string }
export interface ApiErrorDetail { field?: string; reason: string; resource_id?: string; conflict_id?: string }
export interface ApiErrorEnvelope { code: string; message: string; details?: ApiErrorDetail[]; trace_id?: string }
export interface CursorPage<T> { items: T[]; next_cursor: string | null; has_more: boolean }
export interface CursorQuery { cursor?: string; limit?: number; sort?: string }

export interface DataScope { type: DataScopeType; org_ids?: string[] }
export interface CurrentUser { id: string; display_name: string; role: RoleCode; permissions: string[]; data_scope?: DataScope; org_id?: string | null; timezone: string }
export interface LoginData { access_token: string; expires_in: number; refresh_token: string; user: CurrentUser }
export interface RegisterRequest { username: string; password: string; display_name: string; email?: string | null; timezone?: string | null }
export interface WechatChallengeCreate { challenge_id: string; qr_code_url: string; expires_at: string }
export interface WechatChallengeState { status: WechatChallengeStatus; expires_at: string }

export interface Task {
  id: string; title: string; description: string | null; status: TaskStatus; progress: number; priority: Priority; visibility: Visibility
  planned_start_at: string | null; planned_end_at: string | null; deadline_at: string | null; estimated_minutes: number | null
  actual_minutes: number | null; overdue: boolean; source: TaskSource; owner_id: string; version: number; created_at: string; updated_at: string
}
export interface TaskQuery extends CursorQuery { status?: TaskStatus; overdue?: boolean; priority?: Priority; start_at?: string; end_at?: string; keyword?: string }
export interface TaskCreateRequest { title: string; description?: string | null; priority?: Priority; visibility?: Visibility; planned_start_at?: string | null; planned_end_at?: string | null; deadline_at?: string | null; estimated_minutes?: number | null }
export type TaskUpdateRequest = Partial<Pick<Task, 'title' | 'description' | 'priority' | 'visibility'>>
export interface TaskScheduleRequest { planned_start_at: string; planned_end_at: string }
export interface TaskCalendarUpdateRequest { title: string; description?: string | null; priority: Priority; planned_start_at: string | null; planned_end_at: string | null; deadline_at?: string | null; estimated_minutes?: number | null }
export interface TaskProgressRequest { progress: number; actual_minutes?: number | null }
export interface TaskPostponeRequest { new_planned_start_at: string; new_planned_end_at: string; reason: string }
export interface BatchCommandResult { succeeded_ids: string[]; failed: Array<{ task_id: string; code: string }> }
export interface CalendarTaskSummary { id: string; title: string; status: TaskStatus; planned_start_at: string | null; planned_end_at: string | null }
export interface CalendarDay { date: string; task_count: number; overdue_count?: number; tasks?: CalendarTaskSummary[] }
export interface CalendarData { view: CalendarView; range_start: string; range_end: string; days: CalendarDay[] }
export interface DashboardOverview { total: number; pending: number; in_progress: number; done: number; overdue: number }

export interface PlanReminderSuggestion { lead_minutes: number; repeat_count?: number; channels: ReminderChannel[] }
export interface PlanItem { client_item_id: string; title: string; description?: string | null; priority: Priority; planned_start_at: string; planned_end_at: string; deadline_at: string | null; estimated_minutes: number; dependency_client_item_ids: string[]; reminders: PlanReminderSuggestion[] }
export interface ConflictSuggestion { start_at?: string; end_at?: string; reason: string }
export interface PlanConflict { id: string; type: ConflictType; plan_item_id: string; conflict_resource_id: string | null; severity: ConflictSeverity; message: string; suggestions: ConflictSuggestion[]; resolution: ConflictResolution | null; ignore_reason: string | null }
export interface PlanSummary { task_count: number; schedule_block_count: number; reminder_count: number }
export interface Plan { id: string; status: PlanStatus; version: number; content_hash: string | null; original_text: string; modified_by_user: boolean; expires_at: string; items: PlanItem[]; conflicts: PlanConflict[]; summary: PlanSummary }
export interface PlanConflictResolutionRequest { conflict_id: string; resolution: ConflictResolution; ignore_reason?: string }
export interface PlanUpdateRequest { items: PlanItem[]; conflict_resolutions: PlanConflictResolutionRequest[] }
export interface PlanValidationResult { id: string; status: 'READY'; version: number; content_hash: string; conflicts: PlanConflict[]; summary: PlanSummary }
export interface PlanExecutionResult { plan_id: string; status: 'EXECUTED'; created_task_ids: string[]; created_schedule_block_ids: string[]; created_reminder_ids: string[] }

export interface ActionProposal { id: string; type: ProposalType; status: ProposalStatus; target_id: string | null; target_version: number | null; before: Record<string, unknown> | null; after: Record<string, unknown> | null; risk_level: RiskLevel; expires_at: string }
export interface ProposalExecutionResult { proposal_id: string; status: 'EXECUTED'; target_id: string; target_version: number }
export interface ProposalRejectResult { proposal_id: string; status: 'REJECTED' }

export interface AgentSession { id: string; scene: AgentScene; status: SessionStatus; last_run_id: string | null; created_at: string; updated_at: string }
export interface AgentRun { run_id: string; session_id: string; status: AgentRunStatus; intent: IntentType | null; result: Record<string, unknown> | null; error: { code: string; message: string } | null; started_at: string | null; completed_at: string | null }
export interface AgentSessionQuery extends CursorQuery { status?: SessionStatus }
export interface AgentRunEventQuery extends CursorQuery { after_event_id?: string }
export interface SseEvent<T = Record<string, unknown>> { event_id: string; run_id: string; session_id: string; sequence: number; occurred_at: string; intent_hint?: IntentType | null; payload: T }
export interface StoredSseEvent<T = Record<string, unknown>> { event_id: string; event: string; sequence: number; occurred_at: string; intent_hint?: IntentType | null; payload: T }
export interface IntentParsedPayload { intent: IntentType; missing_fields: string[]; confidence_level: ConfidenceLevel; goal?: string; deadline_at?: string; priority?: Priority; subtask_count?: number }
export interface ClarificationPayload { questions: string[] }
export interface PlanReadyPayload { plan_id: string | null; version: number; summary: PlanSummary; items?: PlanItem[]; conflicts?: PlanConflict[] }
export interface ActionProposedPayload { proposal_id: string; type: ProposalType; summary: string }
export interface ReportReadyPayload { report_id: string }
export interface RunFailedPayload { code: string; message: string; retryable: boolean }

export interface Reminder { id: string; task_id: string; lead_minutes: number; channels: ReminderChannel[]; status: ReminderStatus; trigger_at: string; version: number; created_at: string }
export interface ReminderQuery extends CursorQuery { task_id?: string; status?: ReminderStatus }
export interface NotificationQuery extends CursorQuery { unread?: boolean; type?: NotificationType }
export interface DeliveryQuery extends CursorQuery { reminder_id?: string; status?: DeliveryStatus; channel?: ReminderChannel }
export interface NotificationItem { id: string; type: NotificationType; title: string; content: string; related_type: RelatedResourceType | null; related_id: string | null; read_at: string | null; created_at: string }
export interface NotificationDelivery { id: string; reminder_id: string; channel: ReminderChannel; status: DeliveryStatus; attempt_count: number; last_attempt_at: string | null; failure_reason: string | null }
export interface AvailableChannel { channel: ReminderChannel; available: boolean; reason: string | null }
export interface ReminderCreateOptions { tasks: Task[] }

export interface ReportMetrics { completed_count: number; overdue_count: number; completion_rate: number; avg_actual_minutes: number | null }
export interface Report { id: string; period: ReportPeriod; start_date: string; end_date: string; status: ReportStatus; metrics: ReportMetrics; summary_text?: string; created_at: string }
export interface ReportQuery extends CursorQuery { period?: ReportPeriod; status?: ReportStatus; start_date?: string; end_date?: string }
export interface ReportGenerateRequest { period: ReportPeriod; start_date: string; end_date: string }
export interface UserProfile { id: string; display_name: string; avatar_url: string | null; phone_masked: string | null; email_masked: string | null; timezone: string }
export interface UserPreferences { work_days: number[]; work_start_time: string; work_end_time: string; default_lead_minutes: number; preferred_channels: ReminderChannel[] }
export interface ActivityLog { id: string; task_id: string; action: ActivityAction; operator_type: OperatorType; operator_id: string; before: Record<string, unknown> | null; after: Record<string, unknown> | null; created_at: string }

export interface AdminUser { id: string; username: string; display_name: string; role: RoleCode; org_id: string | null; status: EnabledStatus; created_at: string }
export interface AdminAccount extends AdminUser { org_ids: string[] }
export interface RoleDefinition { code: RoleCode; permissions: string[] }
export interface OrganizationNode { id: string; name: string; parent_id: string | null; path: string; created_at: string; children?: OrganizationNode[] }
export interface AdminAgent { id: string; name: string; status: EnabledStatus; description: string }
export interface PromptTemplate { id: string; name: string; description: string; latest_version: number; published_version: number | null }
export interface PromptVersion { version: number; content: string; status: PromptVersionStatus; created_at: string }
export interface AgentTool { id: string; name: string; path: string; enabled: boolean; timeout_ms: number; retry_limit: number }
export interface Strategy { version: number; planning_window_days: number; max_daily_planned_minutes: number; conflict_buffer_minutes: number; published_at: string }
export interface AuditLog { id: string; actor_id: string; action: string; target_type: string | null; target_id: string | null; created_at: string }
export interface AdminAgentRun extends AgentRun { user_id: string }
export interface AgentRunDetail extends AdminAgentRun { events: StoredSseEvent[] }
export interface NotificationChannelConfig { code: ReminderChannel; enabled: boolean; app_id: string | null; app_secret_masked: string | null }
export interface MessageTemplate { id: string; channel: ReminderChannel; scene: string; subject: string; body: string; status: EnabledStatus }
export interface MetricsSummary { period: ReportPeriod; sample_size: number; task_completion_rate: number; avg_plan_accept_rate: number; avg_first_byte_ms: number }
export interface MetricsTrendPoint { date: string; value: number }
export interface InterventionRecord { id: string; run_id: string; proposal_id: string | null; intervention_type: string; created_at: string }
export interface ExportJob { export_id: string; status: ExportStatus }
export interface SuperAdminTransferResult { previous_super_admin_id: string; new_super_admin_id: string; previous_role: 'ADMIN'; new_role: 'SUPER_ADMIN'; sessions_revoked: boolean; reauthentication_required: boolean }

export interface AdminListQuery extends CursorQuery { keyword?: string; org_id?: string; status?: EnabledStatus; role?: RoleCode }
export interface AuditLogQuery extends CursorQuery { actor_id?: string; action?: string; target_type?: string; start_date?: string; end_date?: string }
export interface AgentRunQuery extends CursorQuery { user_id?: string; status?: AgentRunStatus; intent?: IntentType; start_date?: string; end_date?: string }
export interface PromptQuery extends CursorQuery { keyword?: string }
export interface MessageTemplateQuery extends CursorQuery { channel?: ReminderChannel; scene?: string; status?: EnabledStatus }
export interface InterventionQuery extends CursorQuery { run_id?: string; intervention_type?: string; start_date?: string; end_date?: string }
export interface MetricsSummaryQuery { period?: ReportPeriod; start_date?: string; end_date?: string }
