import { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useRouter } from '../context/RouterContext.tsx';
import { formatPrice } from '../lib/format.ts';

export function MortgageCalculator({
  initialPrice = 1250000,
  compact = false,
  showSearchCta = false,
}: {
  initialPrice?: number;
  compact?: boolean;
  showSearchCta?: boolean;
}) {
  const { navigate } = useRouter();
  const [price, setPrice] = useState(Math.min(4000000, Math.max(250000, initialPrice)));
  const [depositPct, setDepositPct] = useState(20);
  const [rate, setRate] = useState(4.6);
  const [years, setYears] = useState(25);

  const calc = useMemo(() => {
    const deposit = (price * depositPct) / 100;
    const principal = Math.max(0, price - deposit);
    const monthlyRate = rate / 100 / 12;
    const months = years * 12;
    const monthly =
      monthlyRate === 0
        ? principal / months
        : (principal * monthlyRate * Math.pow(1 + monthlyRate, months)) /
          (Math.pow(1 + monthlyRate, months) - 1);
    const totalPaid = monthly * months;
    const totalInterest = Math.max(0, totalPaid - principal);
    const principalShare = totalPaid + deposit > 0 ? (principal / (principal + totalInterest + deposit)) * 100 : 50;
    const depositShare = totalPaid + deposit > 0 ? (deposit / (principal + totalInterest + deposit)) * 100 : 20;
    const interestShare = Math.max(0, 100 - principalShare - depositShare);

    return {
      deposit,
      principal,
      monthly,
      totalInterest,
      principalShare,
      depositShare,
      interestShare,
    };
  }, [price, depositPct, rate, years]);

  return (
    <div
      className={`bg-[#E7E6E1] border border-[#314E52]/15 rounded-sm ${compact ? 'p-5 space-y-5' : 'p-7 sm:p-9'}`}
    >
      <div className={compact ? 'space-y-5' : 'grid grid-cols-1 lg:grid-cols-12 gap-8 items-center'}>
        <div className={compact ? 'space-y-4' : 'lg:col-span-7 space-y-5'}>
          {!compact && (
            <div>
              <p className="text-xs font-medium text-[#9B5715] mb-1">Interactive Planning Tool</p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#223437]">
                Live Payment & Budget Estimator
              </h2>
              <p className="mt-1.5 text-sm text-[#526568]">
                Drag any slider to explore illustrative monthly figures and jump straight to matching properties.
              </p>
            </div>
          )}
          {compact && (
            <div>
              <h3 className="font-display text-2xl font-semibold text-[#223437]">
                Illustrative Mortgage Estimate
              </h3>
              <p className="text-xs text-[#526568]">Adjust deposit, rate, and term to explore monthly repayments.</p>
            </div>
          )}

          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-xs mb-2">
                <span className="font-medium text-[#526568]">Target Property Price</span>
                <span className="font-semibold text-[#223437] tabular-nums">{formatPrice(price)}</span>
              </div>
              <input
                type="range"
                min={250000}
                max={4000000}
                step={25000}
                value={price}
                onChange={(e) => setPrice(Number(e.target.value))}
                className="kestrel-slider w-full"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <div className="flex justify-between text-xs mb-2">
                  <span className="font-medium text-[#526568]">Deposit</span>
                  <span className="font-semibold text-[#223437] tabular-nums">{depositPct}%</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={60}
                  step={5}
                  value={depositPct}
                  onChange={(e) => setDepositPct(Number(e.target.value))}
                  className="kestrel-slider w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-2">
                  <span className="font-medium text-[#526568]">Interest Rate</span>
                  <span className="font-semibold text-[#223437] tabular-nums">{rate.toFixed(1)}%</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={9}
                  step={0.1}
                  value={rate}
                  onChange={(e) => setRate(Number(e.target.value))}
                  className="kestrel-slider w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-2">
                  <span className="font-medium text-[#526568]">Term</span>
                  <span className="font-semibold text-[#223437] tabular-nums">{years} yrs</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={35}
                  step={5}
                  value={years}
                  onChange={(e) => setYears(Number(e.target.value))}
                  className="kestrel-slider w-full"
                />
              </div>
            </div>
          </div>
        </div>

        <div className={compact ? 'space-y-4 pt-4 border-t border-[#314E52]/12' : 'lg:col-span-5 bg-[#314E52] text-[#F5EEDC] rounded-sm p-6 sm:p-7 space-y-5'}>
          <div>
            <div className={`text-xs ${compact ? 'text-[#526568]' : 'text-[#F5EEDC]/75'}`}>
              Estimated Monthly Repayment
            </div>
            <div className={`font-display text-4xl sm:text-5xl font-semibold tabular-nums mt-1 ${compact ? 'text-[#314E52]' : 'text-[#F2A154]'}`}>
              {formatPrice(Math.round(calc.monthly))}
              <span className={`text-base font-sans font-normal ${compact ? 'text-[#526568]' : 'text-[#F5EEDC]/75'}`}>
                {' '}/ mo
              </span>
            </div>
          </div>

          {/* Live animated stacked breakdown bar */}
          <div className="space-y-2">
            <div className={`h-2.5 w-full rounded-sm overflow-hidden flex ${compact ? 'bg-[#F5EEDC]' : 'bg-[#243B3E]'}`}>
              <div
                className="h-full bg-[#F2A154] transition-all duration-300"
                style={{ width: `${calc.depositShare}%` }}
                title="Deposit"
              />
              <div
                className={`h-full transition-all duration-300 ${compact ? 'bg-[#314E52]' : 'bg-[#F5EEDC]'}`}
                style={{ width: `${calc.principalShare}%` }}
                title="Loan principal"
              />
              <div
                className="h-full bg-[#8EA8AC] transition-all duration-300"
                style={{ width: `${calc.interestShare}%` }}
                title="Estimated total interest"
              />
            </div>
            <div className={`flex flex-wrap gap-x-4 gap-y-1 text-xs tabular-nums ${compact ? 'text-[#526568]' : 'text-[#F5EEDC]/80'}`}>
              <span>Deposit: {formatPrice(Math.round(calc.deposit))}</span>
              <span>Loan: {formatPrice(Math.round(calc.principal))}</span>
              <span>Interest: {formatPrice(Math.round(calc.totalInterest))}</span>
            </div>
          </div>

          {showSearchCta && (
            <button
              type="button"
              onClick={() => navigate(`/search?status=For+Sale&maxPrice=${price}`)}
              className="w-full h-11 inline-flex items-center justify-center gap-2 text-sm font-semibold rounded-sm bg-[#F2A154] text-[#223437] hover:bg-[#DE8E40] transition-colors"
            >
              Find properties up to {formatPrice(price)}
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
