// Phone layout for the board: a second template that runs on the board's own logic.
// The template is written in parts (tpl/*.html) and stitched into the shell here.
import './css/base.css';
import './css/shell.css';
import './css/today.css';
import './css/filters.css';
import './css/lead-summary.css';
import './css/lead-quotes.css';
import './css/lead-customer.css';
import './css/outcome.css';
import './css/message.css';
import './css/stats.css';
import './css/learn.css';
import './css/admin.css';
import './css/admin-messages.css';
import './css/alerts.css';
import './css/add-policy.css';
import './css/quote-card.css';
import './css/issue.css';
import './css/veh-edit.css';
import './css/quote-sent.css';
import './css/renew.css';
import './css/manager.css';
import './css/lead-history.css';
import './css/relationship.css';
import './css/service.css';
import './css/pickup.css';
import './css/approvals.css';
import shell from './tpl/shell.html?raw';
import lead from './tpl/lead.html?raw';
import today from './tpl/today.html?raw';
import filters from './tpl/filters.html?raw';
import leadSummary from './tpl/lead-summary.html?raw';
import leadQuotes from './tpl/lead-quotes.html?raw';
import leadCustomer from './tpl/lead-customer.html?raw';
import outcome from './tpl/outcome.html?raw';
import message from './tpl/message.html?raw';
import stats from './tpl/stats.html?raw';
import learn from './tpl/learn.html?raw';
import admin from './tpl/admin.html?raw';
import adminMessages from './tpl/admin-messages.html?raw';
import alerts from './tpl/alerts.html?raw';
import addPolicy from './tpl/add-policy.html?raw';
import quoteCard from './tpl/quote-card.html?raw';
import issue from './tpl/issue.html?raw';
import vehEdit from './tpl/veh-edit.html?raw';
import quoteSent from './tpl/quote-sent.html?raw';
import renew from './tpl/renew.html?raw';
import renewStatus from './tpl/renew-status.html?raw';
import adminSponsor from './tpl/admin-sponsor.html?raw';
import adminMove from './tpl/admin-move.html?raw';
import managerCoupons from './tpl/manager-coupons.html?raw';
import datacheck from './tpl/datacheck.html?raw';
import leadHistory from './tpl/lead-history.html?raw';
import relationship from './tpl/relationship.html?raw';
import relStrip from './tpl/rel-strip.html?raw';
import service from './tpl/service.html?raw';
import serviceCar from './tpl/service-car.html?raw';
import pickupForm from './tpl/pickup-form.html?raw';
import pickupStatus from './tpl/pickup-status.html?raw';
import pickupCard from './tpl/pickup-card.html?raw';
import pickupList from './tpl/pickup-list.html?raw';
import pickupCollect from './tpl/pickup-collect.html?raw';
import pickupTeam from './tpl/pickup-team.html?raw';
import approvals from './tpl/approvals.html?raw';
import approvalStrip from './tpl/approval-strip.html?raw';
import couponWallet from './tpl/coupon-wallet.html?raw';
import couponRow from './tpl/coupon-row.html?raw';
import couponRedeem from './tpl/coupon-redeem.html?raw';
import { assemble } from './assemble';

export { MOBILE_QUERY, withMobile } from './logic';

export const mobileTemplate = assemble(shell, {
  approvals, 'approval-strip': approvalStrip, 'coupon-wallet': couponWallet, 'coupon-row': couponRow, 'coupon-redeem': couponRedeem, lead, today, filters, 'lead-summary': leadSummary, 'lead-quotes': leadQuotes, 'lead-customer': leadCustomer,
  outcome, message, stats, learn, admin, 'admin-messages': adminMessages, alerts, 'lead-history': leadHistory, 'add-policy': addPolicy, 'quote-card': quoteCard, issue, 'veh-edit': vehEdit, 'quote-sent': quoteSent, renew, 'renew-status': renewStatus, 'admin-sponsor': adminSponsor, 'admin-move': adminMove, 'manager-coupons': managerCoupons, datacheck, relationship, 'rel-strip': relStrip, service, 'service-car': serviceCar, 'pickup-form': pickupForm, 'pickup-status': pickupStatus, 'pickup-card': pickupCard, 'pickup-list': pickupList, 'pickup-collect': pickupCollect, 'pickup-team': pickupTeam,
});
