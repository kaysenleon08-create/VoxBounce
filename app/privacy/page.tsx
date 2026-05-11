// app/privacy/page.tsx

export default function PrivacyPage() {
  return (
    <main style={{ padding: "2rem", maxWidth: "800px", margin: "0 auto", fontFamily: "sans-serif", lineHeight: "1.6" }}>
      <h1>Privacy Policy for VoxBounce</h1>
      <p><strong>Effective Date:</strong> March 25, 2026</p>

      <h2>1. Service Description</h2>
      <p>
        VoxBounce provides automated communication tools for businesses. When a call to a participating business is missed, our system automatically sends a text-back message to help the caller provide their information to the business owner. 
      </p>

      <h2>2. Consent & Messaging</h2>
      <p>
        By calling a business number that uses VoxBounce, you consent to receive automated text-back messages and follow-ups to collect your request details.
      </p>
      <ul>
        <li><strong>Opt-In:</strong> Triggered automatically by your inbound call.</li>
        <li><strong>Opt-Out:</strong> Reply <strong>STOP</strong> to cancel messages.</li>
        <li><strong>Help:</strong> Reply <strong>HELP</strong> for assistance. Standard message and data rates may apply.</li>
      </ul>

      <h2>3. Data Protection</h2>
      <p>
        We do not share any collected mobile information with third parties or affiliates for marketing or promotional purposes. Your phone numbers, messages, or other data collected via VoxBounce will remain confidential and will not be used for purposes outside providing our service.
      </p>

      <h2>4. Data Storage & Usage</h2>
      <p>
        All information collected during automated text conversations is summarized and stored in private Google Sheets for the business you contacted. We do not sell, lease, or otherwise distribute this data. Data is retained only as necessary to provide the service.
      </p>

      <h2>5. Cookies & Tracking</h2>
      <p>
        VoxBounce does not use tracking cookies or analytics to store personal information tied to your phone number or messages. Any technical cookies used are strictly for site functionality and not for marketing.
      </p>

      <h2>6. Third-Party Services</h2>
      <p>
        We may use third-party services such as Twilio and Google Sheets to process and store messages. These services are bound by their own privacy policies and we ensure that your information is handled securely.
      </p>

      <h2>7. Contact Information</h2>
      <p>
        If you have any questions regarding this privacy policy or your data, you may contact us at:<br/>
        <strong>Email:</strong> tinaberning42@gmail.com<br/>
        <strong>Website:</strong> vox-bounce-taupe.vercel.app
      </p>

      <p style={{ fontSize: "0.85rem", color: "#555" }}>
        By using VoxBounce services, you acknowledge that you have read and agree to this Privacy Policy.
      </p>
    </main>
  );
}
