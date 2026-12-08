import os
import smtplib
import imaplib
import ssl
import time
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.utils import formatdate, make_msgid, formataddr
from email.header import Header

SMTP_SERVER = 'mail.xivizley.com.tr'
IMAP_SERVER = 'mail.xivizley.com.tr'
SMTP_PORT = 465
IMAP_PORT = 993

SENDER_USER = os.environ.get('SMTP_USER', 'destek@xivizley.com.tr')
SENDER_PASS = os.environ.get('SMTP_PASS', '')
SENDER_NAME = 'XIVIZLEY Team'

RECIPIENT_EMAIL = 'lara@realmarketlabs.com'
RECIPIENT_NAME = 'Lara Valencia'
CC_EMAIL = 'alperen@xivizley.com.tr'

IN_REPLY_TO = '<178966244189.2032158.3471817862500614992@server-matuto-01>'
SUBJECT = 'Re: Xivizley in Brazil: opportunities I found'

plain_text = """Hi Lara,

Thank you for reaching out and for your thoughtful analysis of XIVIZLEY. Expanding into Brazil's thriving self-hosting and homelab community sounds like a promising opportunity, and localized positioning alongside Brazilian VDS partners could provide strong mutual value.

Before we review your outline, we want to establish clear operating principles from our side:

1. Complete Independence & Zero Bureaucracy:
XIVIZLEY is an agile, founder-led platform. We do not enter into restrictive exclusivity agreements, retainer contracts, or burdensome agency paperwork. We stay 100% focused on product engineering and community utility.

2. Lightweight & Frictionless Collaboration:
As you noted ("You keep building; we run the local distribution"), this collaboration must remain light and clean. If local VDS partnerships and community campaigns prove genuinely mutually beneficial, we will happily support them. However, if the arrangement becomes restrictive, complicated, or unconstructive at any point, we reserve the right to immediately disengage without obligations.

3. Localization & Canvas Support:
We are open to integrating a Portuguese (pt-BR) language package into our canvas and template catalog to support Brazilian homelab users.

With these expectations clear, we are open to reviewing your concise first-market outline directly over email. Please keep it practical, focused, and straightforward.

Best regards,

Alperen
Founder, XIVIZLEY
https://xivizley.com.tr
"""

html_text = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Re: Xivizley in Brazil</title>
</head>
<body style="margin: 0; padding: 24px; background-color: #0b0f19; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #cbd5e1; line-height: 1.6;">
  <div style="max-width: 620px; margin: 0 auto; background: #111827; border: 1px solid #1e293b; border-radius: 12px; padding: 28px; box-shadow: 0 10px 25px rgba(0,0,0,0.5);">
    
    <div style="border-bottom: 1px solid #1e293b; padding-bottom: 16px; margin-bottom: 20px;">
      <h2 style="margin: 0; color: #38bdf8; font-size: 20px; font-weight: 700; letter-spacing: -0.5px;">XIVIZLEY</h2>
      <p style="margin: 4px 0 0 0; color: #94a3b8; font-size: 13px;">Visual Homelab & Docker Architecture Platform</p>
    </div>

    <p style="margin-top: 0; color: #f1f5f9; font-size: 15px;">Hi Lara,</p>

    <p style="color: #cbd5e1; font-size: 14px;">
      Thank you for reaching out and for your thoughtful analysis of XIVIZLEY. Expanding into Brazil's thriving self-hosting and homelab community sounds like a promising opportunity, and localized positioning alongside Brazilian VDS partners could provide strong mutual value.
    </p>

    <p style="color: #cbd5e1; font-size: 14px;">
      Before we review your outline, we want to establish clear operating principles from our side:
    </p>

    <div style="background: rgba(15, 23, 42, 0.7); border-left: 3px solid #38bdf8; padding: 14px 16px; border-radius: 6px; margin: 16px 0;">
      <p style="margin: 0 0 10px 0; font-size: 13.5px; color: #f8fafc;">
        <strong>1. Complete Independence & Zero Bureaucracy:</strong><br>
        XIVIZLEY is an agile, founder-led platform. We do not enter into restrictive exclusivity agreements, retainer contracts, or burdensome agency paperwork. We stay 100% focused on product engineering and community utility.
      </p>
      <p style="margin: 0 0 10px 0; font-size: 13.5px; color: #f8fafc;">
        <strong>2. Lightweight & Frictionless Collaboration:</strong><br>
        As you noted (<em>"You keep building; we run the local distribution"</em>), this collaboration must remain light and clean. If local VDS partnerships and community campaigns prove genuinely mutually beneficial, we will happily support them. However, if the arrangement becomes restrictive, complicated, or unconstructive at any point, we reserve the right to immediately disengage without obligations.
      </p>
      <p style="margin: 0; font-size: 13.5px; color: #f8fafc;">
        <strong>3. Localization & Canvas Support:</strong><br>
        We are open to integrating a Portuguese (pt-BR) language package into our canvas and template catalog to support Brazilian homelab users.
      </p>
    </div>

    <p style="color: #cbd5e1; font-size: 14px;">
      With these expectations clear, we are open to reviewing your concise first-market outline directly over email. Please keep it practical, focused, and straightforward.
    </p>

    <div style="margin-top: 28px; padding-top: 16px; border-top: 1px solid #1e293b; font-size: 13px; color: #94a3b8;">
      <p style="margin: 0; color: #f8fafc; font-weight: 600;">Alperen</p>
      <p style="margin: 2px 0 0 0;">Founder, <a href="https://xivizley.com.tr" style="color: #38bdf8; text-decoration: none;">XIVIZLEY</a></p>
      <p style="margin: 2px 0 0 0; color: #64748b;">destek@xivizley.com.tr</p>
    </div>

  </div>
</body>
</html>
"""

def send_reply():
    msg = MIMEMultipart('alternative')
    msg['Subject'] = SUBJECT
    
    # Encode display names RFC 2047
    msg['From'] = formataddr((str(Header(SENDER_NAME, 'utf-8')), SENDER_USER))
    msg['To'] = formataddr((str(Header(RECIPIENT_NAME, 'utf-8')), RECIPIENT_EMAIL))
    msg['Cc'] = CC_EMAIL
    msg['Date'] = formatdate(localtime=True)
    msg['Message-ID'] = make_msgid(domain='xivizley.com.tr')
    msg['In-Reply-To'] = IN_REPLY_TO
    msg['References'] = IN_REPLY_TO

    part1 = MIMEText(plain_text, 'plain', 'utf-8')
    part2 = MIMEText(html_text, 'html', 'utf-8')
    msg.attach(part1)
    msg.attach(part2)

    context = ssl.create_default_context()
    
    print(f"Connecting to SMTP {SMTP_SERVER}:{SMTP_PORT}...")
    with smtplib.SMTP_SSL(SMTP_SERVER, SMTP_PORT, context=context) as server:
        server.login(SENDER_USER, SENDER_PASS)
        recipients = [RECIPIENT_EMAIL, CC_EMAIL]
        server.sendmail(SENDER_USER, recipients, msg.as_string())
        print("✓ Email sent successfully via SMTP!")

    # Save to Sent mailbox on IMAP
    try:
        print(f"Connecting to IMAP {IMAP_SERVER}:{IMAP_PORT} to save sent message...")
        mail = imaplib.IMAP4_SSL(IMAP_SERVER, IMAP_PORT)
        mail.login(SENDER_USER, SENDER_PASS)
        
        # Check available mailboxes
        res, mailboxes = mail.list()
        sent_folder = 'Sent'
        for mb in mailboxes:
            mb_str = mb.decode('utf-8', errors='ignore')
            if 'Sent' in mb_str or 'Sent Messages' in mb_str:
                sent_folder = mb_str.split(' "/" ')[-1].strip('"')
                break
                
        mail.append(sent_folder, '\\Seen', imaplib.Time2Internaldate(time.time()), msg.as_bytes())
        print(f"✓ Message appended to {sent_folder} folder!")
        mail.logout()
    except Exception as e:
        print(f"Notice: IMAP sent save failed ({e}), but SMTP delivery succeeded.")

if __name__ == '__main__':
    send_reply()
