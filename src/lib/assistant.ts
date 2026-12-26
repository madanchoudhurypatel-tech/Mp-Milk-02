import type { AppSettings, Language, MilkEntry } from '../types';
import {
  addDaysToISO,
  formatINR,
  getCurrentMonthISO,
  getTodayISO,
  round1,
  round2,
  safeNumber,
} from './formatters';
import { buildBillingCycles } from './rateEngine';

export interface AssistantReply {
  text: string;
  source: 'offline_rules' | 'local_llm';
}

function summarizeEntries(items: MilkEntry[]) {
  const liter = round2(items.reduce((s, e) => s + safeNumber(e.liter), 0));
  const amount = round2(items.reduce((s, e) => s + safeNumber(e.total), 0));
  const avgFat = items.length
    ? round1(items.reduce((s, e) => s + safeNumber(e.fat), 0) / items.length)
    : 0;
  const avgRate = liter > 0 ? round2(amount / liter) : 0;
  const cow = items.filter((e) => e.animal === 'Cow');
  const buf = items.filter((e) => e.animal === 'Buffalo');
  return {
    count: items.length,
    liter,
    amount,
    avgFat,
    avgRate,
    cowLiter: round2(cow.reduce((s, e) => s + safeNumber(e.liter), 0)),
    cowAmount: round2(cow.reduce((s, e) => s + safeNumber(e.total), 0)),
    bufLiter: round2(buf.reduce((s, e) => s + safeNumber(e.liter), 0)),
    bufAmount: round2(buf.reduce((s, e) => s + safeNumber(e.total), 0)),
  };
}

export function answerOfflineRuleBased(
  query: string,
  entries: MilkEntry[],
  settings: AppSettings
): string {
  const q = query.trim().toLowerCase();
  const hi = settings.lang === 'hi';
  const today = getTodayISO();
  const yesterday = addDaysToISO(today, -1);
  const currentMonth = getCurrentMonthISO();

  if (!q) {
    return hi
      ? 'कृपया अपना सवाल लिखें, जैसे "आज का दूध" या "10 दिन का बिल"।'
      : 'Kripya apna sawal likhein, jaise "aaj ka dudh" ya "10 din ka bill".';
  }

  // Rate formula query
  if (
    q.includes('rate') ||
    q.includes('formula') ||
    q.includes('bhav') ||
    q.includes('रेट') ||
    q.includes('भाव') ||
    q.includes('फॉर्मूला') ||
    q.includes('slab')
  ) {
    const s = settings.buffaloSlabs;
    return hi
      ? `वर्तमान दूध रेट फॉर्मूला:\n• गाय: ₹${settings.cowBase.toFixed(2)} + (फैट × ${settings.cowMult.toFixed(2)})\n• भैंस स्लैब 1 (≤${s[0].maxFat}%): ₹${s[0].base.toFixed(2)} + (फैट × ${s[0].multiplier.toFixed(2)})\n• भैंस स्लैब 2 (≤${s[1].maxFat}%): ₹${s[1].base.toFixed(2)} + (फैट × ${s[1].multiplier.toFixed(2)})\n• भैंस स्लैब 3 (>${s[1].maxFat}%): ₹${s[2].base.toFixed(2)} + (फैट × ${s[2].multiplier.toFixed(2)})`
      : `Aapka current milk rate formula:\n• Cow (Gay): ₹${settings.cowBase.toFixed(2)} + (Fat × ${settings.cowMult.toFixed(2)})\n• Buffalo Slab 1 (≤${s[0].maxFat}%): ₹${s[0].base.toFixed(2)} + (Fat × ${s[0].multiplier.toFixed(2)})\n• Buffalo Slab 2 (≤${s[1].maxFat}%): ₹${s[1].base.toFixed(2)} + (Fat × ${s[1].multiplier.toFixed(2)})\n• Buffalo Slab 3 (>${s[1].maxFat}%): ₹${s[2].base.toFixed(2)} + (Fat × ${s[2].multiplier.toFixed(2)})`;
  }

  // Today's milk
  if (
    q.includes('aaj') ||
    q.includes('today') ||
    q.includes('आज')
  ) {
    const list = entries.filter((e) => e.rawDate === today);
    if (!list.length) {
      return hi
        ? `आज (${today.split('-').reverse().join('-')}) अभी तक कोई दूध एंट्री नहीं है।`
        : `Aaj (${today.split('-').reverse().join('-')}) abhi tak koi entry nahi hui hai.`;
    }
    const s = summarizeEntries(list);
    return hi
      ? `आज का हिसाब (${s.count} एंट्री):\n• कुल दूध: ${s.liter.toFixed(2)} L\n• कुल कमाई: ${formatINR(s.amount)}\n• औसत फैट: ${s.avgFat.toFixed(1)}% | औसत दर: ${formatINR(s.avgRate)}/L\n• गाय: ${s.cowLiter.toFixed(2)} L | भैंस: ${s.bufLiter.toFixed(2)} L`
      : `Aaj ka hisab (${s.count} entries):\n• Total Dudh: ${s.liter.toFixed(2)} L\n• Total Kamaai: ${formatINR(s.amount)}\n• Avg Fat: ${s.avgFat.toFixed(1)}% | Avg Rate: ${formatINR(s.avgRate)}/L\n• Cow: ${s.cowLiter.toFixed(2)} L | Buffalo: ${s.bufLiter.toFixed(2)} L`;
  }

  // Yesterday's milk
  if (q.includes('kal') || q.includes('yesterday') || q.includes('कल')) {
    const list = entries.filter((e) => e.rawDate === yesterday);
    if (!list.length) {
      return hi
        ? 'कल के लिए कोई दूध एंट्री नहीं मिली।'
        : 'Kal ke liye koi entry nahi mili.';
    }
    const s = summarizeEntries(list);
    return hi
      ? `कल का हिसाब (${s.count} एंट्री):\n• कुल दूध: ${s.liter.toFixed(2)} L\n• कुल कमाई: ${formatINR(s.amount)}\n• औसत फैट: ${s.avgFat.toFixed(1)}%`
      : `Kal ka hisab (${s.count} entries):\n• Total Dudh: ${s.liter.toFixed(2)} L\n• Total Kamaai: ${formatINR(s.amount)}\n• Avg Fat: ${s.avgFat.toFixed(1)}%`;
  }

  // 10-day billing cycle
  if (
    q.includes('10') ||
    q.includes('das') ||
    q.includes('cycle') ||
    q.includes('bill') ||
    q.includes('बिल') ||
    q.includes('साइकिल')
  ) {
    const cycles = buildBillingCycles(entries, currentMonth);
    const lines = cycles.map((c) =>
      hi
        ? `• ${c.label}: ${c.totalLiter.toFixed(2)} L · औसत फैट ${c.avgFat.toFixed(1)}% · ${formatINR(c.totalAmount)}`
        : `• ${c.label}: ${c.totalLiter.toFixed(2)} L · Avg Fat ${c.avgFat.toFixed(1)}% · ${formatINR(c.totalAmount)}`
    );
    return hi
      ? `इस महीने (${currentMonth}) का 10-दिन बिलिंग साइकिल:\n${lines.join('\n')}`
      : `Is mahine (${currentMonth}) ka 10-din ka bill:\n${lines.join('\n')}`;
  }

  // Average fat
  if (
    q.includes('fat') ||
    q.includes('average') ||
    q.includes('avg') ||
    q.includes('ausat') ||
    q.includes('फैट') ||
    q.includes('औसत')
  ) {
    if (!entries.length) {
      return hi ? 'अभी कोई एंट्री उपलब्ध नहीं है।' : 'Abhi koi entry available nahi hai.';
    }
    const cutoff = addDaysToISO(today, -7);
    const last7 = entries.filter((e) => e.rawDate >= cutoff);
    const all = summarizeEntries(entries);
    const s7 = summarizeEntries(last7);
    return hi
      ? `फैट सारांश:\n• कुल औसत फैट: ${all.avgFat.toFixed(1)}% (${all.count} एंट्री)\n• पिछले 7 दिन का औसत फैट: ${s7.avgFat.toFixed(1)}% (${s7.count} एंट्री)\n• औसत दर: ${formatINR(all.avgRate)}/L`
      : `Fat summary:\n• Overall Avg Fat: ${all.avgFat.toFixed(1)}% (${all.count} entries)\n• Last 7 days Avg Fat: ${s7.avgFat.toFixed(1)}% (${s7.count} entries)\n• Overall Avg Rate: ${formatINR(all.avgRate)}/L`;
  }

  // Cow vs Buffalo breakdown
  if (
    q.includes('cow') ||
    q.includes('gay') ||
    q.includes('buffalo') ||
    q.includes('bhains') ||
    q.includes('गाय') ||
    q.includes('भैंस') ||
    q.includes('compare') ||
    q.includes('vs')
  ) {
    const monthList = entries.filter((e) => e.rawDate.startsWith(currentMonth));
    const s = summarizeEntries(monthList);
    return hi
      ? `इस महीने गाय व भैंस की तुलना:\n• गाय (Cow): ${s.cowLiter.toFixed(2)} L · ${formatINR(s.cowAmount)}\n• भैंस (Buffalo): ${s.bufLiter.toFixed(2)} L · ${formatINR(s.bufAmount)}`
      : `Is mahine Cow vs Buffalo:\n• Cow (Gay): ${s.cowLiter.toFixed(2)} L · ${formatINR(s.cowAmount)}\n• Buffalo (Bhains): ${s.bufLiter.toFixed(2)} L · ${formatINR(s.bufAmount)}`;
  }

  // Monthly total
  if (
    q.includes('mahine') ||
    q.includes('month') ||
    q.includes('total') ||
    q.includes('kamaai') ||
    q.includes('kul') ||
    q.includes('महीने') ||
    q.includes('कुल') ||
    q.includes('कमाई')
  ) {
    const monthList = entries.filter((e) => e.rawDate.startsWith(currentMonth));
    if (!monthList.length) {
      return hi
        ? `इस महीने (${currentMonth}) अभी कोई दूध एंट्री दर्ज नहीं है।`
        : `Is mahine (${currentMonth}) abhi koi entry record nahi hai.`;
    }
    const s = summarizeEntries(monthList);
    return hi
      ? `इस महीने का कुल (${s.count} एंट्री):\n• कुल दूध: ${s.liter.toFixed(2)} L\n• कुल कमाई: ${formatINR(s.amount)}\n• औसत फैट: ${s.avgFat.toFixed(1)}% | औसत दर: ${formatINR(s.avgRate)}/L\n• गाय: ${s.cowLiter.toFixed(2)} L | भैंस: ${s.bufLiter.toFixed(2)} L`
      : `Is mahine ka total (${s.count} entries):\n• Total Dudh: ${s.liter.toFixed(2)} L\n• Total Kamaai: ${formatINR(s.amount)}\n• Avg Fat: ${s.avgFat.toFixed(1)}% | Avg Rate: ${formatINR(s.avgRate)}/L\n• Cow: ${s.cowLiter.toFixed(2)} L | Buffalo: ${s.bufLiter.toFixed(2)} L`;
  }

  // Highest entry
  if (
    q.includes('high') ||
    q.includes('max') ||
    q.includes('zyada') ||
    q.includes('ज्यादा') ||
    q.includes('सर्वोच्च')
  ) {
    if (!entries.length) {
      return hi ? 'अभी कोई एंट्री नहीं है।' : 'Abhi koi entry nahi hai.';
    }
    const top = [...entries].sort((a, b) => b.total - a.total)[0];
    return hi
      ? `सबसे बड़ी एंट्री:\n• तारीख: ${top.date} (${top.shift})\n• पशु: ${top.animal === 'Cow' ? 'गाय' : 'भैंस'}\n• मात्रा: ${top.liter.toFixed(2)} L · फैट ${top.fat.toFixed(1)}%\n• कुल राशि: ${formatINR(top.total)}`
      : `Sabse badi entry:\n• Date: ${top.date} (${top.shift})\n• Pashu: ${top.animal}\n• Quantity: ${top.liter.toFixed(2)} L · Fat ${top.fat.toFixed(1)}%\n• Total: ${formatINR(top.total)}`;
  }

  // Default helpful response with snapshot
  const overall = summarizeEntries(entries);
  return hi
    ? `ऑफलाइन सारांश (${overall.count} कुल एंट्री):\n• कुल दूध: ${overall.liter.toFixed(2)} L\n• कुल राशि: ${formatINR(overall.amount)}\n\nआप पूछ सकते हैं: "आज का दूध", "इस महीने का कुल", "औसत फैट", "10 दिन का बिल", या "रेट फॉर्मूला"।`
    : `Offline snapshot (${overall.count} total entries):\n• Total Dudh: ${overall.liter.toFixed(2)} L\n• Total Amount: ${formatINR(overall.amount)}\n\nTry asking: "aaj ka dudh", "is mahine ka total", "average fat", "10 din ka bill", or "rate formula".`;
}

/**
 * Queries either the optional configured local LLM endpoint
 * (http://127.0.0.1:PORT/v1/chat/completions) with a short timeout,
 * or falls back seamlessly to the instant rule-based offline assistant.
 */
export async function querySmartAssistant(
  prompt: string,
  entries: MilkEntry[],
  settings: AppSettings
): Promise<AssistantReply> {
  if (settings.localLlmEnabled && settings.localLlmEndpoint.trim()) {
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 3500);
      const localSummary = answerOfflineRuleBased(prompt, entries, settings);

      const response = await fetch(settings.localLlmEndpoint.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          model: settings.localLlmModel || 'local-model',
          messages: [
            {
              role: 'system',
              content: `You are MP Milk's offline dairy accounting assistant for farmer ${settings.farmer}. Answer concisely in ${settings.lang === 'hi' ? 'Hindi' : 'Hinglish/English'} using ONLY these verified local facts:\n${localSummary}`,
            },
            { role: 'user', content: prompt },
          ],
          temperature: 0.2,
          max_tokens: 240,
        }),
      });
      window.clearTimeout(timer);

      if (response.ok) {
        const data = await response.json();
        const content = data?.choices?.[0]?.message?.content;
        if (typeof content === 'string' && content.trim()) {
          return { text: content.trim(), source: 'local_llm' };
        }
      }
    } catch {
      // gracefully fall through to instant rule-based offline assistant
    }
  }

  return {
    text: answerOfflineRuleBased(prompt, entries, settings),
    source: 'offline_rules',
  };
}

export async function testLocalLlmEndpoint(endpoint: string): Promise<{ ok: boolean; detail: string }> {
  if (!endpoint.trim()) {
    return { ok: false, detail: 'Please enter a valid endpoint URL.' };
  }
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 2500);
    const res = await fetch(endpoint.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model: 'local-model',
        messages: [{ role: 'user', content: 'ping' }],
        max_tokens: 8,
      }),
    });
    window.clearTimeout(timer);
    if (res.ok) return { ok: true, detail: 'Local LLM server responded successfully.' };
    return { ok: false, detail: `Server returned HTTP ${res.status}.` };
  } catch {
    return {
      ok: false,
      detail: 'Could not reach local server. Rule-based offline assistant stays active.',
    };
  }
}
