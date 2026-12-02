import { admin, appUrl, esc, mailHtml, sendMail } from './util.ts';

// deno-lint-ignore no-explicit-any
type Profile = any;

export async function approveUser(p: Profile) {
  const db = admin();
  const { error } = await db
    .from('profiles')
    .update({ status: 'approved', approval_token: null, decided_at: new Date().toISOString() })
    .eq('id', p.id)
    .eq('status', 'pending');
  if (error) throw error;
  await sendMail(
    p.email,
    'Your CFE Exam Trainer account is active',
    mailHtml(
      'Welcome to CFE Exam Trainer!',
      [`Hi <b>${esc(p.username)}</b>, your account has been approved. You can now log in with your username and password.`],
      [{ label: 'Open the app', href: appUrl(), color: '#1f5eff' }],
    ),
  );
}

/** Reject: email the user, then delete the account so the username and email can be used again. */
export async function rejectUser(p: Profile, expired = false) {
  const db = admin();
  // Claim the row first so two runs cannot both act on it
  const { data: claimed } = await db
    .from('profiles')
    .update({ status: 'rejected', approval_token: null, decided_at: new Date().toISOString() })
    .eq('id', p.id)
    .eq('status', 'pending')
    .select('id');
  if (!claimed?.length) return;
  try {
    await sendMail(
      p.email,
      'Your CFE Exam Trainer request',
      mailHtml('Request not approved', [
        `Hi <b>${esc(p.username)}</b>, your request to access CFE Exam Trainer was not approved${expired ? ' within 24 hours' : ''}.`,
      ]),
    );
  } finally {
    await db.auth.admin.deleteUser(p.id);
  }
}
