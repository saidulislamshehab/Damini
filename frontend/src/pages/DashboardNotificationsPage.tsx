import { Link } from 'react-router-dom';
import { Bell, CheckCheck, Trash2, Check, ArrowUpRight } from 'lucide-react';
import { DashboardLayout } from '../components/workspace/DashboardLayout';
import { EmptyState } from '../components/workspace/WorkspaceUi';
import { useWorkspace } from '../context/workspaceStore';

export function DashboardNotificationsPage() {
  const {
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
  } = useWorkspace();

  return (
    <DashboardLayout
      eyebrow="ACCOUNT / NOTIFICATIONS CENTER"
      titleLines={[{ text: 'Activity &' }, { text: 'Notifications.', indent: true }]}
      subtitle="Stay updated on completed analyses, review suggestions, saved reports, and meter updates."
    >
      <section className="sq-mint px-4 py-12 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-[1440px] space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border border-[var(--line)] bg-[var(--color-surface)] p-5">
            <div className="flex items-center gap-3">
              <Bell className="h-5 w-5 text-[#ff4500]" />
              <div>
                <p className="font-display text-lg font-semibold text-[var(--color-fg)]">
                  {unreadCount} Unread Notification{unreadCount === 1 ? '' : 's'}
                </p>
                <p className="lab-mono text-[10px] text-[var(--color-fg-dim)]">
                  {notifications.length} TOTAL IN DATABASE
                </p>
              </div>
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllNotificationsRead}
                className="inline-flex cursor-pointer items-center gap-2 border border-[var(--line-strong)] bg-[var(--color-fg)] px-4 py-2 font-mono text-xs uppercase tracking-[0.08em] text-[var(--color-base)] hover:border-[#ff4500] hover:bg-[#ff4500] hover:text-white"
              >
                <CheckCheck className="h-4 w-4" />
                <span>Mark All as Read</span>
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <EmptyState
              title="No notifications yet"
              description="Notifications are created automatically when analyses complete, reports are saved, or meters are registered."
            />
          ) : (
            <div className="divide-y divide-[var(--line)] border border-[var(--line)] bg-[var(--color-surface)]">
              {notifications.map((ntf) => (
                <div
                  key={ntf.id}
                  className={`flex flex-wrap items-start justify-between gap-4 p-5 sm:px-7 ${
                    !ntf.isRead ? 'border-l-4 border-l-[#ff4500] bg-[#ff4500]/5' : ''
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`lab-mono px-2 py-0.5 text-[10px] ${
                          ntf.type === 'review_required'
                            ? 'bg-[#ff4500] text-white'
                            : 'bg-[var(--color-fg)] text-[var(--color-base)]'
                        }`}
                      >
                        {ntf.type.replace('_', ' ')}
                      </span>
                      <span className="lab-mono text-[10px] text-[var(--color-fg-dim)]">
                        {ntf.createdAt.slice(0, 10)}
                      </span>
                      {!ntf.isRead && (
                        <span className="lab-mono text-[10px] font-bold text-[#ff4500]">UNREAD</span>
                      )}
                    </div>
                    <h2 className="mt-2 font-display text-lg font-semibold text-[var(--color-fg)]">
                      {ntf.title}
                    </h2>
                    <p className="mt-1 text-sm text-[var(--color-fg-dim)]">{ntf.message}</p>
                    {ntf.link && (
                      <Link
                        to={ntf.link}
                        onClick={() => {
                          if (!ntf.isRead) markNotificationRead(ntf.id);
                        }}
                        className="mt-2 inline-flex items-center gap-1 font-mono text-xs uppercase tracking-[0.08em] text-[#ff4500] no-underline hover:underline"
                      >
                        <span>View details</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {!ntf.isRead && (
                      <button
                        type="button"
                        aria-label={`Mark "${ntf.title}" as read`}
                        onClick={() => markNotificationRead(ntf.id)}
                        className="inline-flex cursor-pointer items-center gap-1 border border-[var(--line-strong)] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--color-fg)] hover:border-[#ff4500] hover:text-[#ff4500]"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Mark Read</span>
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label={`Delete notification "${ntf.title}"`}
                      onClick={() => deleteNotification(ntf.id)}
                      className="cursor-pointer p-2 text-[var(--color-fg-dim)] hover:text-[#ff4500]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </DashboardLayout>
  );
}
