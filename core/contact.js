import { campaignData, measure } from './analytics.js';
import { formatLeadQualificationMessage, clearLeadQualificationUI } from './leadQualification.js';

// Public anonymous project key for the Edge gateway. No CRM table privileges.
const gatewayKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJsZmJ3aW10Z3Jlamp1bnR3dXJ3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTExNzAwOTQsImV4cCI6MjEwNjc0NjA5NH0.AxAI-XeH6U_w7HY71wmld4mlAxCKtuuvnhSlEsc8DIM';
const endpoint = 'https://blfbwimtgrejjuntwurw.supabase.co/functions/v1/ojo-website-contact';

export function bindContact({form, feedback, submitBtn, draft, i18n, service}) {
  let requestId;
  feedback.setAttribute('role','status');
  const trap = document.createElement('input');
  trap.name = 'website';
  trap.autocomplete = 'off';
  trap.hidden = true;
  form.append(trap);
  for (const [field,limit] of Object.entries({name:120,email:254,company:160,message:4000})) {
    form.elements.namedItem(field).maxLength = limit;
  }
  form.addEventListener('input', () => { requestId = undefined; });
  form.addEventListener('input', () => measure('form_start',{method:'form'}), {once:true});
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submitBtn.disabled) return;
    const values = Object.fromEntries(new FormData(form));
    const data = {service, campaign:campaignData()};
    for (const name of ['name','email','company','message','website']) data[name] = String(values[name] || '').trim();
    data.message = formatLeadQualificationMessage(draft, data.message, i18n);
    if (service === 'contact' && ['digital','cgi','branding','experiential'].includes(data.campaign.service)) {
      data.service = data.campaign.service;
    }
    submitBtn.disabled = true;
    form.setAttribute('aria-busy','true');
    feedback.hidden = true;
    const fields = [...form.querySelectorAll('input,textarea')];
    fields.forEach(el => { el.readOnly = true; });
    try {
      requestId ||= crypto.randomUUID();
      const response = await fetch(endpoint,{
        method:'POST',headers:{'Content-Type':'application/json',apikey:gatewayKey,Authorization:'Bearer '+gatewayKey},
        body:JSON.stringify({...data,id:requestId}),signal:AbortSignal.timeout(18000),
        referrerPolicy:'no-referrer',credentials:'omit'
      });
      if (!response.ok) throw Error('Contact failed');
      const result = await response.json();
      if (result.accepted !== true) throw Error('Contact not confirmed');
      if (!result.duplicate) measure('generate_lead',{method:'form',transaction_id:requestId});
      form.reset();
      clearLeadQualificationUI(form, draft);
      for (const key of Object.keys(draft)) {
        if (key !== 'qualification') draft[key] = '';
      }
      requestId = undefined;
      feedback.textContent = i18n.t('contact.sentFeedback');
    } catch {
      feedback.textContent = i18n.t('contact.errorFeedback');
    } finally {
      fields.forEach(el => { el.readOnly = false; });
      feedback.hidden = false;
      submitBtn.disabled = false;
      form.removeAttribute('aria-busy');
    }
  });
}
