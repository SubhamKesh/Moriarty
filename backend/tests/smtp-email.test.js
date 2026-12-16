import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';

let smtpServer;
let emailService;
const receivedEmails = [];

/**
 * Minimal zero-dependency local SMTP server using node:net.
 * Captures the raw RFC 5322 email payload sent by nodemailer.
 */
function createMockSmtpServer() {
  return net.createServer((socket) => {
    let buffer = '';
    let inDataMode = false;
    let rawData = '';

    socket.write('220 localhost MockSMTP Ready\r\n');

    socket.on('data', (chunk) => {
      buffer += chunk.toString('utf8');

      while (true) {
        if (inDataMode) {
          const endIdx = buffer.indexOf('\r\n.\r\n');
          if (endIdx === -1) break;
          rawData += buffer.slice(0, endIdx);
          buffer = buffer.slice(endIdx + 5);
          inDataMode = false;
          receivedEmails.push(rawData);
          rawData = '';
          socket.write('250 2.0.0 OK queued\r\n');
          continue;
        }

        const lineEnd = buffer.indexOf('\r\n');
        if (lineEnd === -1) break;
        const line = buffer.slice(0, lineEnd);
        buffer = buffer.slice(lineEnd + 2);
        const upper = line.toUpperCase();

        if (upper.startsWith('EHLO') || upper.startsWith('HELO')) {
          socket.write('250-localhost\r\n250 OK\r\n');
        } else if (upper.startsWith('MAIL FROM:') || upper.startsWith('RCPT TO:') || upper.startsWith('RSET')) {
          socket.write('250 OK\r\n');
        } else if (upper === 'DATA') {
          inDataMode = true;
          socket.write('354 End data with <CR><LF>.<CR><LF>\r\n');
        } else if (upper === 'QUIT') {
          socket.write('221 Bye\r\n');
          socket.end();
        } else {
          socket.write('250 OK\r\n');
        }
      }
    });
  });
}

before(async () => {
  smtpServer = createMockSmtpServer();
  await new Promise((resolve) => smtpServer.listen(0, '127.0.0.1', resolve));
  const { port } = smtpServer.address();

  // Point emailService at our local mock SMTP server before importing it
  process.env.SMTP_HOST = '127.0.0.1';
  process.env.SMTP_PORT = String(port);
  process.env.SMTP_USER = '';
  process.env.SMTP_PASS = '';
  process.env.EMAIL_FROM = 'Moriarty Hackathon <noreply@moriarty.test>';
  process.env.EMAIL_REPLY_TO = 'support@moriarty.test';

  emailService = await import('../src/core/emailService.js');
});

after(async () => {
  if (smtpServer) {
    await new Promise((resolve) => smtpServer.close(resolve));
  }
});

describe('SMTP Email Service Verification', () => {
  it('1. sendPaymentStatusEmail delivers via SMTP with From and Reply-To headers', async () => {
    const result = await emailService.sendPaymentStatusEmail({
      to: 'leader@team.test',
      teamName: 'Baker Street',
      teamCode: 'M7K4P9RX',
      status: 'APPROVED',
    });

    assert.equal(result.sent, true);
    assert.ok(result.messageId, 'Expected SMTP messageId');

    const raw = receivedEmails.at(-1);
    assert.ok(raw, 'Mock SMTP server should have captured the email');
    assert.match(raw, /From:\s*Moriarty Hackathon <noreply@moriarty\.test>/i);
    assert.match(raw, /Reply-To:\s*support@moriarty\.test/i);
    assert.match(raw, /To:\s*leader@team\.test/i);
    assert.match(raw, /Subject:\s*Moriarty Hackathon .* Payment Verified \(Baker Street\)/i);
  });

  it('2. sendRoundStageEmail delivers via SMTP with correct shortlist subject and Reply-To', async () => {
    const result = await emailService.sendRoundStageEmail({
      to: 'member1@team.test, member2@team.test',
      teamName: 'Baker Street',
      teamCode: 'M7K4P9RX',
      stageStatus: 'SECOND_ROUND_SELECTED',
    });

    assert.equal(result.sent, true);

    const raw = receivedEmails.at(-1);
    assert.match(raw, /Reply-To:\s*support@moriarty\.test/i);
    assert.match(raw, /Subject:\s*Moriarty Hackathon .* Shortlisted for Round 2 \(Baker Street\)/i);
  });
});