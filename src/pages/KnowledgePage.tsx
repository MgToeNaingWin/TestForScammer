import { BookOpen } from 'lucide-react';
import { KNOWLEDGE_QA } from '../lib/knowledge';
import { cardClass } from '../components/ui';

export function KnowledgePage() {
  return (
    <div>
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 text-brand">
          <BookOpen className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h1 lang="my" className="text-2xl font-bold tracking-tight text-navy sm:text-3xl">
            လိမ်လည်မှု သိမှတ်စရာများ
          </h1>
        </div>
      </div>
      <p lang="my" className="mt-3 max-w-2xl text-[15px] leading-relaxed text-slate-600 sm:text-base">
        အွန်လိုင်း လိမ်လည်မှုများအကြောင်း အမေးများသောမေးခွန်းများအတွက် ရိုးရှင်းသော အဖြေများ။
      </p>

      <div className="mt-6 space-y-4">
        {KNOWLEDGE_QA.map((item) => (
          <article key={item.id} className={`${cardClass} p-5 sm:p-6`}>
            <div className="flex items-start gap-2.5">
              
              <h2 className="min-w-0 text-navy">
                <span lang="my" className="break-anywhere block text-base font-semibold leading-relaxed">
                  {item.questionMy}
                </span>
              </h2>
            </div>
            <p lang="my" className="break-anywhere mt-3 text-[15px] leading-relaxed text-slate-800">
              {item.answerMy}
            </p>
          </article>
        ))}
      </div>

      <div className="mt-6 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-sm leading-relaxed text-slate-600">
        <p lang="my" className="break-anywhere">
          ဤအကြံပြုချက်များသည် ယေဘုယျ လုံခြုံရေး အကြံပြုချက်များသာ ဖြစ်ပါသည်။ ငွေ သို့မဟုတ် ဘဏ်အချက်အလက်
          ဆုံးရှုံးခဲ့လျှင် သင့်ဘဏ်နှင့် ရဲကို ချက်ချင်း ဆက်သွယ်ပါ။
        </p>
      </div>
    </div>
  );
}
