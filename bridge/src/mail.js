import { ImapFlow } from 'imapflow';
import nodemailer from 'nodemailer';
import MailComposer from 'nodemailer/lib/mail-composer/index.js';
import { simpleParser } from 'mailparser';
import { decodeBody, findTextPart, htmlToText, makePreview } from './preview.js';

function notFound(msg = 'Message not found') {
  const e = new Error(msg);
  e.status = 404;
  e.code = 'NOT_FOUND';
  return e;
}

function tlsOptions(server) {
  return { rejectUnauthorized: !server.allowSelfSigned, minVersion: 'TLSv1.2' };
}

function imapClient(acc) {
  return new ImapFlow({
    host: acc.imap.host,
    port: acc.imap.port,
    secure: acc.imap.secure,
    auth: { user: acc.username, pass: acc.password },
    tls: tlsOptions(acc.imap),
    logger: false,
    disableAutoIdle: true,
    connectionTimeout: 20_000,
  });
}

function smtpTransport(acc) {
  return nodemailer.createTransport({
    host: acc.smtp.host,
    port: acc.smtp.port,
    secure: acc.smtp.secure,
    requireTLS: !acc.smtp.secure,
    auth: { user: acc.username, pass: acc.password },
    tls: tlsOptions(acc.smtp),
    connectionTimeout: 20_000,
    logger: false,
  });
}

async function withImap(acc, fn) {
  const client = imapClient(acc);
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.logout().catch(() => client.close());
  }
}

async function withMailbox(acc, folder, fn) {
  return withImap(acc, async (client) => {
    const lock = await client.getMailboxLock(folder);
    try {
      return await fn(client);
    } finally {
      lock.release();
    }
  });
}

function addresses(list) {
  return (list || []).map((a) => ({ name: a.name || '', address: a.address || '' }));
}

function parsedAddresses(field) {
  return [].concat(field || []).flatMap((o) => o.value || []).map((v) => ({ name: v.name || '', address: v.address || '' }));
}

function hasAttachment(node) {
  if (!node) return false;
  if (node.disposition === 'attachment') return true;
  return (node.childNodes || []).some(hasAttachment);
}

function summary(m) {
  const flags = [...(m.flags || [])];
  const env = m.envelope || {};
  return {
    uid: m.uid,
    subject: env.subject || '',
    from: addresses(env.from),
    to: addresses(env.to),
    cc: addresses(env.cc),
    date: (env.date || m.internalDate || null),
    messageId: env.messageId || null,
    inReplyTo: env.inReplyTo || null,
    flags,
    seen: flags.includes('\\Seen'),
    flagged: flags.includes('\\Flagged'),
    size: m.size || 0,
    hasAttachments: hasAttachment(m.bodyStructure),
    preview: '',
  };
}

const SUMMARY_QUERY = { uid: true, envelope: true, flags: true, internalDate: true, size: true, bodyStructure: true };

/**
 * Adds a short text preview to each summary. Best-effort: any failure leaves previews empty.
 * Uses BODY.PEEK (via ImapFlow bodyParts), so messages are NOT marked as read.
 */
async function addPreviews(client, raws, summaries) {
  try {
    const groups = new Map();
    raws.forEach((m, i) => {
      const info = findTextPart(m.bodyStructure);
      if (!info) return;
      if (!groups.has(info.part)) groups.set(info.part, []);
      groups.get(info.part).push({ uid: m.uid, info, s: summaries[i] });
    });
    for (const [part, list] of groups) {
      const byUid = new Map(list.map((x) => [x.uid, x]));
      const range = list.map((x) => x.uid).join(',');
      for await (const msg of client.fetch(range, { uid: true, bodyParts: [part] }, { uid: true })) {
        const x = byUid.get(msg.uid);
        const buf = msg.bodyParts?.get(part);
        if (!x || !buf) continue;
        let text = decodeBody(buf, x.info.encoding, x.info.charset);
        if (x.info.type === 'text/html') text = htmlToText(text);
        x.s.preview = makePreview(text);
      }
    }
  } catch {
    // Previews are optional.
  }
}

async function findSpecial(client, use, fallbacks) {
  const list = await client.list();
  const bySpecial = list.find((f) => f.specialUse === use);
  if (bySpecial) return bySpecial.path;
  const lower = fallbacks.map((n) => n.toLowerCase());
  return list.find((f) => lower.includes(f.name.toLowerCase()))?.path || null;
}

// ---------- public API ----------

export async function testConnection(acc) {
  await withImap(acc, async () => true);
  const transport = smtpTransport(acc);
  try {
    await transport.verify();
  } finally {
    transport.close();
  }
  return true;
}

export async function listFolders(acc) {
  return withImap(acc, async (client) => {
    const list = await client.list({ statusQuery: { messages: true, unseen: true } });
    return list.map((f) => ({
      path: f.path,
      name: f.name,
      delimiter: f.delimiter,
      specialUse: f.specialUse || null,
      subscribed: Boolean(f.subscribed),
      selectable: !f.flags?.has?.('\\Noselect'),
      messages: f.status?.messages ?? null,
      unseen: f.status?.unseen ?? null,
    }));
  });
}

export async function createFolder(acc, path) {
  return withImap(acc, async (client) => {
    const r = await client.mailboxCreate(path);
    return { path: r.path, created: r.created };
  });
}

export async function renameFolder(acc, from, to) {
  return withImap(acc, async (client) => {
    const r = await client.mailboxRename(from, to);
    return { path: r.newPath };
  });
}

export async function deleteFolder(acc, path) {
  return withImap(acc, async (client) => {
    await client.mailboxDelete(path);
    return { deleted: true };
  });
}

export async function listMessages(acc, { folder = 'INBOX', page = 1, pageSize = 50 }) {
  return withMailbox(acc, folder, async (client) => {
    const total = client.mailbox.exists;
    const end = total - (page - 1) * pageSize;
    if (!total || end < 1) return { total, page, pageSize, messages: [] };
    const start = Math.max(1, end - pageSize + 1);
    const raws = [];
    for await (const m of client.fetch(`${start}:${end}`, SUMMARY_QUERY)) raws.push(m);
    const messages = raws.map(summary);
    await addPreviews(client, raws, messages);
    messages.reverse();
    return { total, page, pageSize, messages };
  });
}

export async function searchMessages(acc, { folder = 'INBOX', query, limit = 100 }) {
  return withMailbox(acc, folder, async (client) => {
    const uids = await client.search(
      { or: [{ subject: query }, { from: query }, { to: query }, { body: query }] },
      { uid: true },
    );
    if (!uids || !uids.length) return { total: 0, messages: [] };
    const selected = uids.slice(-limit);
    const raws = [];
    for await (const m of client.fetch(selected.join(','), SUMMARY_QUERY, { uid: true })) raws.push(m);
    const messages = raws.map(summary);
    await addPreviews(client, raws, messages);
    messages.sort((a, b) => new Date(b.date) - new Date(a.date));
    return { total: uids.length, messages };
  });
}

async function fetchParsed(client, uid) {
  const m = await client.fetchOne(String(uid), { source: true, flags: true }, { uid: true });
  if (!m || !m.source) throw notFound();
  return { m, parsed: await simpleParser(m.source) };
}

export async function getMessage(acc, folder, uid) {
  return withMailbox(acc, folder, async (client) => {
    const { m, parsed: p } = await fetchParsed(client, uid);
    return {
      uid,
      folder,
      flags: [...(m.flags || [])],
      subject: p.subject || '',
      from: parsedAddresses(p.from),
      to: parsedAddresses(p.to),
      cc: parsedAddresses(p.cc),
      replyTo: parsedAddresses(p.replyTo),
      date: p.date || null,
      messageId: p.messageId || null,
      inReplyTo: p.inReplyTo || null,
      references: [].concat(p.references || []),
      text: p.text || '',
      // Raw HTML: the client MUST sanitize it (DOMPurify + sandboxed iframe, remote images blocked).
      html: p.html || null,
      attachments: p.attachments.map((a, index) => ({
        index,
        filename: a.filename || `piece-jointe-${index + 1}`,
        contentType: a.contentType,
        size: a.size,
        inline: Boolean(a.related),
        cid: a.cid || null,
      })),
    };
  });
}

export async function getAttachment(acc, folder, uid, index) {
  return withMailbox(acc, folder, async (client) => {
    const { parsed } = await fetchParsed(client, uid);
    const a = parsed.attachments[index];
    if (!a) throw notFound('Attachment not found');
    return { filename: a.filename || `piece-jointe-${index + 1}`, contentType: a.contentType, content: a.content };
  });
}

export async function setFlags(acc, folder, uids, { add = [], remove = [] }) {
  return withMailbox(acc, folder, async (client) => {
    const range = uids.join(',');
    if (add.length) await client.messageFlagsAdd(range, add, { uid: true });
    if (remove.length) await client.messageFlagsRemove(range, remove, { uid: true });
    return { updated: uids.length };
  });
}

export async function moveMessages(acc, folder, uids, destination) {
  return withMailbox(acc, folder, async (client) => {
    await client.messageMove(uids.join(','), destination, { uid: true });
    return { moved: uids.length, destination };
  });
}

/** Moves to Trash, or deletes permanently when already in Trash (or no Trash exists). */
export async function deleteMessages(acc, folder, uids) {
  return withImap(acc, async (client) => {
    const trash = await findSpecial(client, '\\Trash', ['Trash', 'Corbeille', 'Deleted Items', 'Deleted Messages']);
    const lock = await client.getMailboxLock(folder);
    try {
      if (trash && trash !== folder) {
        await client.messageMove(uids.join(','), trash, { uid: true });
        return { movedToTrash: uids.length, trash };
      }
      await client.messageDelete(uids.join(','), { uid: true });
      return { deleted: uids.length };
    } finally {
      lock.release();
    }
  });
}

function composeOptions(acc, msg) {
  return {
    from: acc.displayName ? { name: acc.displayName, address: acc.email } : acc.email,
    to: msg.to,
    cc: msg.cc,
    bcc: msg.bcc,
    subject: msg.subject,
    text: msg.text,
    html: msg.html,
    inReplyTo: msg.inReplyTo,
    references: msg.references,
    attachments: msg.attachments.map((a) => ({
      filename: a.filename,
      contentType: a.contentType,
      content: Buffer.from(a.content, 'base64'),
    })),
  };
}

async function buildRaw(options) {
  const node = new MailComposer(options).compile();
  const raw = await node.build();
  return { raw, messageId: node.messageId() };
}

export async function sendMessage(acc, msg) {
  const { raw, messageId } = await buildRaw(composeOptions(acc, msg));
  const transport = smtpTransport(acc);
  let info;
  try {
    info = await transport.sendMail({
      envelope: { from: acc.email, to: [...msg.to, ...msg.cc, ...msg.bcc] },
      raw,
    });
  } finally {
    transport.close();
  }

  let savedToSent = false;
  const providerSavesSent = acc.imap.host === 'imap.gmail.com';
  if (acc.appendSent && !providerSavesSent) {
    try {
      await withImap(acc, async (client) => {
        const sent = await findSpecial(client, '\\Sent', ['Sent', 'Envoyés', 'Sent Items', 'Sent Messages']);
        if (sent) {
          await client.append(sent, raw, ['\\Seen']);
          savedToSent = true;
        }
      });
    } catch {
      // The message was sent; failing to copy it to Sent is reported, not thrown.
    }
  }
  return { messageId, accepted: info.accepted, rejected: info.rejected, savedToSent };
}

export async function saveDraft(acc, msg, replaceUid) {
  const { raw } = await buildRaw(composeOptions(acc, msg));
  return withImap(acc, async (client) => {
    const drafts = await findSpecial(client, '\\Drafts', ['Drafts', 'Brouillons']);
    if (!drafts) throw notFound('Drafts folder not found');
    const res = await client.append(drafts, raw, ['\\Draft', '\\Seen']);
    if (replaceUid) {
      const lock = await client.getMailboxLock(drafts);
      try {
        await client.messageDelete(String(replaceUid), { uid: true });
      } finally {
        lock.release();
      }
    }
    return { folder: drafts, uid: res?.uid ?? null };
  });
}
