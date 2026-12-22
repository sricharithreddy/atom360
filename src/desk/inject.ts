// Desktop parity: puts the features that started on the phone into the desktop board's template.
// The board file stays as designed; each part goes in at a named anchor. If a new board moves an
// anchor, injectDesk reports it (and the contract test fails), instead of silently dropping a feature.
// Parts reuse the phone's own markup where it fits, inside `.m-app.m-desk` so the phone styles apply.
import today from '../mobile/tpl/today.html?raw';
import leadQuotes from '../mobile/tpl/lead-quotes.html?raw';
import leadCustomer from '../mobile/tpl/lead-customer.html?raw';
import relTpl from '../mobile/tpl/relationship.html?raw';
import relStrip from '../mobile/tpl/rel-strip.html?raw';
import adminSponsor from '../mobile/tpl/admin-sponsor.html?raw';
import adminMove from '../mobile/tpl/admin-move.html?raw';
import addPolicy from '../mobile/tpl/add-policy.html?raw';
import quoteCard from '../mobile/tpl/quote-card.html?raw';
import issue from '../mobile/tpl/issue.html?raw';
import vehEdit from '../mobile/tpl/veh-edit.html?raw';
import quoteSent from '../mobile/tpl/quote-sent.html?raw';
import renew from '../mobile/tpl/renew.html?raw';
import datacheck from '../mobile/tpl/datacheck.html?raw';
import stats from '../mobile/tpl/stats.html?raw';
import service from '../mobile/tpl/service.html?raw';
import serviceCar from '../mobile/tpl/service-car.html?raw';
import pickupForm from '../mobile/tpl/pickup-form.html?raw';
import pickupStatus from '../mobile/tpl/pickup-status.html?raw';
import pickupCard from '../mobile/tpl/pickup-card.html?raw';
import pickupList from '../mobile/tpl/pickup-list.html?raw';
import pickupCollect from '../mobile/tpl/pickup-collect.html?raw';
import pickupTeam from '../mobile/tpl/pickup-team.html?raw';
import approvalsPage from './approvals-page.html?raw';
import leadStatus from './lead-status.html?raw';
import upsell from './upsell.html?raw';
import teamToday from './team-today.html?raw';
import couponsBoard from './coupons-board.html?raw';
import approvalStrip from '../mobile/tpl/approval-strip.html?raw';
import approvalsSettings from '../mobile/tpl/approvals-settings.html?raw';
import couponWallet from '../mobile/tpl/coupon-wallet.html?raw';
import couponRow from '../mobile/tpl/coupon-row.html?raw';
import couponRedeem from '../mobile/tpl/coupon-redeem.html?raw';
import { assemble } from '../mobile/assemble';

/** The text between `start` (included) and the matching end tag of its element. */
function cut(src: string, start: string, tag: string): string {
  const i = src.indexOf(start);
  if (i < 0) throw new Error('desk part not found: ' + start);
  const open = new RegExp('<' + tag + '[\\s>]', 'g'), close = '</' + tag + '>';
  let depth = 0, at = i;
  for (;;) {
    open.lastIndex = at;
    const o = open.exec(src), c = src.indexOf(close, at);
    if (c < 0) throw new Error('desk part not closed: ' + start);
    if (o && o.index < c) { depth++; at = o.index + 1; } else { depth--; at = c + close.length; if (depth === 0) return src.slice(i, at); }
  }
}
const wrap = (cls: string, html: string) => '<div class="m-app m-desk ' + cls + '">' + html + '</div>';

const card = cut(today, '<li class="m-card -nopad m-today-card', 'li').replace('<li ', '<div ').replace(/<\/li>$/, '</div>');
const shared = cut(leadQuotes, '<section class="m-card -nopad m-qshare"', 'section');
const expWin = cut(stats, '<div class="m-expwin"', 'div').replace(/mexw/g, 'dexw');
const profile = cut(leadCustomer, '<section class="m-card -nopad m-cust-card" aria-labelledby="mcuP">', 'section');
const CHEV = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 17h14M6 17l1.5-5.5A2 2 0 0 1 9.4 10h5.2a2 2 0 0 1 1.9 1.5L18 17"></path></svg>';

interface Rule { name: string; anchor: string | RegExp; at: 'before' | 'after' | 'replace' | 'afterLine' | 'beforeLine' | 'afterLoopBox'; html: string | ((m: string) => string) }

// Auto-dialer: status and controls at the top of the Call outcome panel; Start calling in the queue header
const AD_PANEL = "<sc-if value=\"{{ m.ad.on }}\"><div class=\"dk-ad\" role=\"status\" aria-live=\"polite\"><div class=\"dk-ad-top\"><span class=\"dk-ad-dot\" aria-hidden=\"true\"></span><strong>{{ m.ad.title }}</strong><span class=\"dk-ad-pos\">{{ m.ad.pos }}</span><sc-if value=\"{{ m.ad.oncallLine }}\"><button type=\"button\" class=\"dk-ad-stopmini\" onClick=\"{{ m.ad.stop }}\">Stop</button></sc-if></div><sc-if value=\"{{ m.ad.ticking }}\"><span class=\"dk-ad-bar\" aria-hidden=\"true\"><span style=\"width: {{ m.ad.pct }}\"></span></span></sc-if><sc-if value=\"{{ m.ad.hasSub }}\"><p class=\"dk-ad-sub\">{{ m.ad.sub }}</p></sc-if><sc-if value=\"{{ m.ad.oncallLine }}\" not><div class=\"dk-ad-btns\"><sc-if value=\"{{ m.ad.preview }}\"><button type=\"button\" class=\"-go\" onClick=\"{{ m.ad.callNow }}\">Call now</button></sc-if><sc-if value=\"{{ m.ad.canResume }}\"><button type=\"button\" class=\"-go\" onClick=\"{{ m.ad.resume }}\">Resume</button></sc-if><sc-if value=\"{{ m.ad.canSkip }}\"><button type=\"button\" onClick=\"{{ m.ad.skip }}\">Skip</button></sc-if><sc-if value=\"{{ m.ad.canPause }}\"><button type=\"button\" onClick=\"{{ m.ad.pause }}\">Pause</button></sc-if><button type=\"button\" onClick=\"{{ m.ad.stop }}\">Stop</button></div></sc-if><sc-if value=\"{{ m.ad.showNext }}\"><span class=\"dk-ad-next\">{{ m.ad.nextLine }}</span></sc-if></div></sc-if>\n";
const AD_START = "<sc-if value=\"{{ m.ad.on }}\" not><button type=\"button\" class=\"dk-adstart\" onClick=\"{{ m.ad.start }}\" title=\"Opens each lead in this list in turn and calls after a 5 second preview\"><svg width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.6 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.6 3.6a1 1 0 0 1-.25 1z\"></path></svg>Start calling</button></sc-if><sc-if value=\"{{ m.ad.on }}\"><span class=\"dk-adrun\"><button type=\"button\" class=\"dk-adstart\" onClick=\"{{ m.ad.resume }}\">Resume calling \u00b7 {{ m.ad.pos }}</button><button type=\"button\" class=\"dk-adstop\" onClick=\"{{ m.ad.stop }}\">Stop</button></span></sc-if>";

const RULES: Rule[] = [

  // One way in, not two: "Scan policy" and "+ New enquiry" both opened Add a policy. A desk has no camera to scan
  // with, so the sheet's first choice reads "Upload policy copy" here (the PDF or photo the customer sent).
  { name: 'header: Scan policy (merged into Add lead)', anchor: /<button type="button" style="[^"]*">Scan policy<\/button>\n?/, at: 'replace', html: '' },
  { name: 'header: Add lead', anchor: /<button type="button" (style="[^"]*">\+ New enquiry<\/button>)/, at: 'replace', html: (m) => m.replace('<button type="button" ', '<button type="button" onClick="{{ m.add.start }}" title="Upload a policy copy or type in a walk-in or phone enquiry" ').replace('+ New enquiry', '+ Add lead') },
  { name: 'rail: Data check', anchor: '{{ nav.admin }}', at: 'afterLine', html: '<sc-if value="{{ m.mgr.isTeam }}"><button type="button" class="dk-rail" onClick="{{ m.mgr.dc.start }}">' + '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4h16v16H4z"></path><path d="M4 10h16M10 10v10"></path><path d="M14 14l2 2 3-4"></path></svg>Data</button></sc-if>' },
  { name: 'queue: stage filter', anchor: '<sc-for list="{{ tabs }}"', at: 'afterLoopBox', html: '' }, // after the tab row, filled below
  { name: 'queue: from the service desk', anchor: '<sc-for list="{{ groups }}"', at: 'before', html: '<sc-if value="{{ m.dk.hasSvc }}">' + wrap('dk-added dk-svc', '<div class="dk-added-h"><strong>From the service desk</strong><span>{{ m.dk.svcCount }}</span></div><div class="dk-added-grid"><sc-for list="{{ m.dk.svc }}" as="card">' + card + '</sc-for></div>') + '</sc-if>\n' },
  { name: 'queue: added by you', anchor: '<sc-for list="{{ groups }}"', at: 'before', html: '<sc-if value="{{ m.dk.hasAdded }}">' + wrap('dk-added', '<div class="dk-added-h"><strong>Added by you</strong><span>{{ m.dk.addedCount }}</span></div><div class="dk-added-grid"><sc-for list="{{ m.dk.added }}" as="card">' + card + '</sc-for></div>') + '</sc-if>\n' },
  { name: 'card: sponsored tag', anchor: '{{ c.srcLine }}</span>', at: 'after', html: '<sc-if value="{{ c.dSponsor }}"><span class="dk-spon">Priority</span></sc-if>' },
  // the service desk says the customer is at the workshop now
  { name: 'card: at workshop tag', anchor: '{{ c.srcLine }}</span>', at: 'after', html: '<sc-if value="{{ c.dHere }}"><span class="dk-here" title="{{ c.dHereText }}">{{ c.dHereLabel }}</span></sc-if>' },
  { name: 'composer: send (a quote becomes an outcome)', anchor: '<button type="button" onClick="{{ mg.send }}"', at: 'replace', html: '<button type="button" onClick="{{ m.dk.sendMsg }}"' },
  { name: 'quotes: live quote actions', anchor: '<span style="font-size: 11.5px; line-height: 1.3; color: #5B6482">Price and link come from the insurer. To change cover, re-quote on its portal and the live price updates here.</span>', at: 'replace', html: '<sc-if value="{{ m.iss.dq.edited }}"><p class="dk-qcover"><strong>{{ m.iss.dq.line }}</strong><span>{{ m.iss.dq.was }}</span></p></sc-if><div class="dk-qacts"><button type="button" class="dk-qedit" onClick="{{ m.iss.editHere }}">Edit cover</button><button type="button" class="dk-issue" onClick="{{ m.iss.startHere }}">Issue policy</button></div>' },
  { name: 'lead header: renewal recorded', anchor: '<sc-for list="{{ flags }}"', at: 'afterLine', html: '<sc-if value="{{ m.ren.status.on }}"><div class="dk-renchip {{ m.ren.status.cls }}"><strong>{{ m.ren.status.title }}</strong><span>{{ m.ren.status.short }}</span><sc-if value="{{ m.ren.status.canDecide }}"><button type="button" class="dk-qedit" onClick="{{ m.ren.status.reject }}">Send back</button><button type="button" class="dk-issue" onClick="{{ m.ren.status.approve }}">Approve as converted</button></sc-if></div></sc-if>' },
  { name: 'quotes: share history', anchor: 'SENDING</span>', at: 'beforeLine', html: wrap('dk-inline dk-shared', shared) + '\n' },
  { name: 'quotes: quote card button', anchor: '<button type="button" disabled="{{ send.cant }}" onClick="{{ send.open }}"', at: 'before', html: '<button type="button" class="dk-qcard" onClick="{{ m.qcard.start }}" title="Make the branded quote card image, to share on any app"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"></path></svg>Share quote card</button>' },
  { name: 'customer: relationship strip + profile', anchor: '<h3 id="cu35"', at: 'afterLine', html: wrap('dk-inline dk-relstrip', relStrip) + '\n'
    + '<sc-if value="{{ m.cust.prof.open }}" not>' + wrap('dk-inline dk-profmini', '<button type="button" class="dk-profmini-b" aria-expanded="false" onClick="{{ m.cust.prof.toggle }}"><span class="dk-profmini-k">Profile</span><span class="dk-profmini-v">{{ m.cust.prof.short }}</span><span class="dk-profmini-more">Show</span></button>') + '</sc-if>\n'
    + '<sc-if value="{{ m.cust.prof.open }}">' + wrap('dk-inline dk-profile', profile) + '</sc-if>\n' },
  { name: 'records: relationship pane', anchor: '<div class="dk-relpane"></div>', at: 'replace', html: wrap('dk-inline dk-rel', relTpl) },
  { name: 'outcome: auto-dialer', anchor: 'id="co12"', at: 'afterLine', html: AD_PANEL },
  { name: 'queue: start calling', anchor: /<button type="button" style="margin-left: auto; height: 38px;[^"]*">Start calling<\/button>/, at: 'replace', html: AD_START },
  { name: 'admin: move by insurer or year', anchor: '{{ adm.rulesShow }}', at: 'beforeLine', html: '<sc-if value="{{ adm.teamShow }}" eq="flex">' + wrap('dk-inline dk-admin', adminMove) + '</sc-if>\n' },
  // which insurer's leads go first is a lead rule, so it sits on Lead rules (desktop tab) above Try a lead
  { name: 'admin: sponsored insurer', anchor: '<section class="ad-card" aria-labelledby="lrH4">', at: 'before', html: wrap('dk-inline dk-admin', adminSponsor) + '\n' },
  // Shruthi: the group caption ("promised callbacks first, then AI qualified, ...") read as noise; the order speaks for itself
  { name: 'queue: drop group caption', anchor: '{{ g.count }} · {{ g.caption }}', at: 'replace', html: '{{ g.count }}' },
  { name: 'lead header: vehicle, editable', anchor: '{{ sel.vehicle }} · speaks {{ sel.lang }} · {{ sel.source }}</span>', at: 'replace', html: '{{ m.sum.vehicle.head }} · speaks {{ sel.lang }} · {{ sel.source }}</span><sc-if value="{{ m.sum.vehicle.canEdit }}"><button type="button" class="dk-vedit" onClick="{{ m.sum.vehicle.edit }}">Edit vehicle</button></sc-if>' },
  { name: 'lead header: issue policy', anchor: '<button type="button" onClick="{{ panelWa }}" style="height: 34px; padding: 0 12px;', at: 'before', html: '<sc-if value="{{ m.ren.canMark }}"><button type="button" class="dk-qedit dk-hdr" onClick="{{ m.ren.mark }}">Mark as renewed</button></sc-if><sc-if value="{{ m.iss.hasLive }}"><button type="button" class="dk-issue" onClick="{{ m.iss.start }}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"></path><path d="M9 12l2 2 4-4"></path></svg>Issue policy</button></sc-if>' },
  { name: 'stats: still open by expiry', anchor: '<sc-for list="{{ st.exits }}" as="ex"', at: 'afterLine', html: wrap('dk-inline dk-expwin', expWin) + '\n' },
  // payment pickups: the caller books one in the call outcome, sees it on the lead and the queue card; the manager on Stats
  { name: 'outcome: payment pickup', anchor: '<div class="co-f" style="display: {{ co.linkShow }}">', at: 'before', html: '<sc-if value="{{ m.pk.form.show }}">' + wrap('dk-inline dk-pkform', pickupForm) + '</sc-if>\n' },
  { name: 'lead header: payment pickup', anchor: '<sc-for list="{{ flags }}"', at: 'afterLine', html: wrap('dk-inline dk-pkst', pickupStatus) + '\n' },
  { name: 'card: payment pickup tag', anchor: '{{ c.srcLine }}</span>', at: 'after', html: '<sc-if value="{{ c.dPk }}"><span class="dk-pick {{ c.dPkCls }}" title="{{ c.dPkText }}">{{ c.dPk }}</span></sc-if>' },
  { name: 'stats: payment pickups', anchor: '{{ st.leadsShow }}', at: 'beforeLine', html: '<sc-if value="{{ st.overShow }}" eq="flex">' + wrap('dk-inline dk-stats', pickupTeam) + '</sc-if>\n' },
  // the Board's third section: the coupon dashboard, ending with discounts by caller
  { name: 'stats: coupons section', anchor: '{{ st.leadsShow }}', at: 'beforeLine', html: '<sc-if value="{{ st.cpTabShow }}" eq="flex"><sc-if value="{{ bdOn }}">' + couponsBoard + '</sc-if></sc-if>\n' },
  // Board (Dec 2026): the manager and the admin start on their dashboard (Stats, in two sections: Lead status and Calling
  // performance); Approvals is its own page, a table. The separate Stats link is not shown to them: Board is Stats.
  { name: 'rail: no separate Stats link for the manager and admin', anchor: /<a href="#" onClick="\{\{ nav\.stats \}\}"[^\n]*<\/a>/, at: 'replace',
    html: (m) => '<sc-if value="{{ m.apr.isTeam }}" not>' + m + '</sc-if>' },
  { name: 'rail: Board and Approvals instead of Today for the manager and admin', anchor: /<a href="#" onClick="\{\{ nav\.today \}\}"[^\n]*<\/a>/, at: 'replace',
    html: (m) => '<sc-if value="{{ m.apr.isTeam }}"><a href="#" onClick="{{ nav.stats }}" aria-current="{{ nav.statsCur }}" style="position: relative; width: 52px; padding: 8px 0; border-radius: 10px; background: {{ nav.statsBg }}; color: {{ nav.statsFg }}; text-decoration: none; display: flex; flex-direction: column; align-items: center; gap: 3px; font-size: 10px; font-weight: {{ nav.statsFw }}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="9" rx="1.5"></rect><rect x="14" y="3" width="7" height="5" rx="1.5"></rect><rect x="14" y="12" width="7" height="9" rx="1.5"></rect><rect x="3" y="16" width="7" height="5" rx="1.5"></rect></svg>Board</a><a href="#" onClick="{{ nav.appr }}" aria-current="{{ nav.apprCur }}" style="position: relative; width: 52px; padding: 8px 0; border-radius: 10px; background: {{ nav.apprBg }}; color: {{ nav.apprFg }}; text-decoration: none; display: flex; flex-direction: column; align-items: center; gap: 3px; font-size: 10px; font-weight: {{ nav.apprFw }}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11l3 3 8-8"></path><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path></svg>Approvals<span aria-label="{{ m.apr.sub }}" style="display: {{ m.apr.badgeShow }}; position: absolute; top: 3px; right: 5px; min-width: 16px; height: 16px; padding: 0 4px; box-sizing: border-box; border-radius: 8px; background: #F472B6; color: #FFFFFF; font-size: 10px; font-weight: 700; align-items: center; justify-content: center">{{ m.apr.badge }}</span></a></sc-if><sc-if value="{{ m.apr.isTeam }}" not>' + m + '</sc-if>' },
  { name: 'approvals: the requests page, as a table', anchor: '<section aria-label="Stats"', at: 'before',
    html: '<section aria-labelledby="apH" class="dk-page" style="display: {{ aprShow }}">' + approvalsPage + '</section>\n' },
  // Lead status, for the manager and admin: key numbers, lead status, outlets, then mix and upsell. They take the place of the
  // four overview tiles (telecallers keep those); the older sections follow underneath.
  { name: 'stats, lead status: key numbers, lead status and outlets', anchor: /<p style="[^"]*">\{\{ st\.overNote \}\}<\/p>\n<div style="[^"]*">\n<sc-for list="\{\{ st\.oTiles \}\}"[^\n]*\n<\/div>\n/, at: 'replace',
    html: (m) => '<sc-if value="{{ bdOn }}" not>' + m + '</sc-if>\n<sc-if value="{{ bdOn }}">' + leadStatus + upsell + '<sc-if value="{{ bd.isAdmin }}"><h2 class="db-sub">Kukatpally outlet in detail</h2></sc-if></sc-if>\n' },
  { name: 'stats, calling performance: team today', anchor: '<div style="display: {{ st.callsShow }}; flex-direction: column; gap: 12px">', at: 'afterLine',
    html: '<sc-if value="{{ bdOn }}">' + teamToday + '</sc-if>\n' },
  { name: 'approvals: settings tab', anchor: '<div class="ad-sec" style="display: {{ adm.walShow }}">', at: 'before', html: approvalsSettings },
  { name: 'send bar: discount is a real field', anchor: '<input id="dc12" type="text" value="0%"', at: 'replace', html: '<input id="dc12" type="text" inputmode="numeric" value="{{ m.apr.lead.disc }}" onChange="{{ m.apr.lead.onDisc }}" placeholder="0"' },
  { name: 'send bar: approval status and ask', anchor: '<button type="button" disabled="{{ send.cant }}" onClick="{{ send.open }}"', at: 'before', html: wrap('dk-inline ap-sendstrip', approvalStrip) },
  // issued coupons, used with the customer's OTP, removed only with a manager's approval (replaces the board's list)
  { name: 'records: coupon wallet', anchor: /<sc-for list="\{\{ cpnRows \}\}"[^\n]*<\/sc-for>/, at: 'replace', html: wrap('dk-inline cw-desk', assemble(couponWallet, { 'coupon-row': couponRow })) },
];
RULES[3].html = '<label class="dk-stage"><span>Stage</span><select onChange="{{ m.dk.onStage }}"><sc-for list="{{ m.dk.stageOpts }}" as="so"><option value="{{ so.val }}" selected="{{ so.on }}">{{ so.label }}</option></sc-for></select></label>\n';
void CHEV;

/** Dialogs and notes the desktop needs, after the board's own markup. */
const OVERLAYS = wrap('dk-overlays', addPolicy + quoteCard + issue + vehEdit + quoteSent + renew + datacheck + `
<sc-if value="{{ m.confirmOpen }}">
<div class="m-dialog" role="alertdialog" aria-modal="true" aria-labelledby="dcfT" aria-describedby="dcfB">
<button type="button" class="m-backdrop" aria-label="Cancel" onClick="{{ m.confirmNo }}"></button>
<div class="m-dialog-card" data-m-layer="confirm" tabindex="-1">
<h2 class="m-h2" id="dcfT">{{ m.confirmTitle }}</h2>
<p class="m-body" id="dcfB">{{ m.confirmBody }}</p>
<div class="m-inline" style="margin-top: 8px"><button type="button" class="m-btn -grow" onClick="{{ m.confirmNo }}">Cancel</button><button type="button" class="m-btn -grow {{ m.confirmCls }}" onClick="{{ m.confirmYes }}">{{ m.confirmYesText }}</button></div>
</div>
</div>
</sc-if>
<sc-if value="{{ m.noteOn }}">
<div class="m-toast" role="status" aria-live="polite"><span>{{ m.note }}</span><button type="button" aria-label="Dismiss" onClick="{{ m.noteOff }}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"></path></svg></button></div>
</sc-if>`);

export interface InjectResult { template: string; missing: string[] }

export function injectDesk(board: string): InjectResult {
  let out = board;
  const missing: string[] = [];
  for (const r of RULES) {
    const m = typeof r.anchor === 'string' ? (out.indexOf(r.anchor) >= 0 ? { index: out.indexOf(r.anchor), text: r.anchor } : null)
      : (() => { const x = r.anchor.exec(out); return x ? { index: x.index, text: x[0] } : null; })();
    if (!m) { missing.push(r.name); continue; }
    const html = typeof r.html === 'function' ? r.html(m.text) : r.html;
    if (r.at === 'replace') out = out.slice(0, m.index) + html + out.slice(m.index + m.text.length);
    else if (r.at === 'before') out = out.slice(0, m.index) + html + out.slice(m.index);
    else if (r.at === 'after') { const e = m.index + m.text.length; out = out.slice(0, e) + html + out.slice(e); }
    else if (r.at === 'afterLoopBox') {
      // after the element that holds the loop: the loop's </sc-for>, then that box's </div>
      const endLoop = out.indexOf('</sc-for>', m.index), endBox = endLoop < 0 ? -1 : out.indexOf('</div>', endLoop);
      if (endBox < 0) { missing.push(r.name); continue; }
      const e = endBox + '</div>'.length; out = out.slice(0, e) + html + out.slice(e);
    }
    else if (r.at === 'beforeLine') { const s = out.lastIndexOf('\n', m.index) + 1; out = out.slice(0, s) + html + out.slice(s); }
    else { let e = out.indexOf('\n', m.index); e = e < 0 ? out.length : e + 1; out = out.slice(0, e) + html + out.slice(e); }
  }
  // A service advisor or field executive signs in to the service desk app, not the board (same app as on the phone)
  const desk = '<sc-if value="{{ m.sa.on }}">' + wrap('dk-sa', assemble(service, { 'service-car': serviceCar, 'pickup-list': pickupList, 'pickup-card': pickupCard, 'pickup-collect': pickupCollect, 'coupon-redeem': couponRedeem, 'coupon-row': couponRow })) + '</sc-if>\n';
  return { template: desk + '<sc-if value="{{ m.sa.on }}" not>\n' + out + '\n</sc-if>\n' + OVERLAYS + '\n', missing };
}
