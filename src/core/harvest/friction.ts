import { AuditBuilder } from '../audit/builder';
import { applyBps, applyPpm } from '../math/rate';
import type { Result, RoundTripFrictionInput, RoundTripFrictionResult } from '../types';

function unsupported(reason: string): Result<RoundTripFrictionResult> {
  return { status: 'UNSUPPORTED', reason, auditSteps: [] };
}

export function calculateRoundTripFriction(
  input: RoundTripFrictionInput,
): Result<RoundTripFrictionResult> {
  const { model } = input;
  if (input.units < 0n || input.pricePerUnitPaise < 0n) {
    return unsupported('Units and price must be non-negative.');
  }
  if (
    model.sttBuy < 0n ||
    model.sttSell < 0n ||
    model.exchangeBoth < 0n ||
    model.stampBuy < 0n ||
    model.gstOnExchange < 0n ||
    model.flatPerOrder < 0n
  ) {
    return unsupported('Friction rates and per-order cost must be non-negative.');
  }

  const sellValuePaise = input.units * input.pricePerUnitPaise;
  const rebuyValuePaise = input.units * input.pricePerUnitPaise;
  const sellSttPaise = applyPpm(sellValuePaise, model.sttSell);
  const sellExchangePaise = applyPpm(sellValuePaise, model.exchangeBoth);
  const sellGstOnExchangePaise = applyBps(sellExchangePaise, model.gstOnExchange);
  const rebuySttPaise = applyPpm(rebuyValuePaise, model.sttBuy);
  const rebuyExchangePaise = applyPpm(rebuyValuePaise, model.exchangeBoth);
  const rebuyGstOnExchangePaise = applyBps(rebuyExchangePaise, model.gstOnExchange);
  const rebuyStampDutyPaise = applyPpm(rebuyValuePaise, model.stampBuy);
  const hasOrders = input.units > 0n;
  const sellFlatOrderPaise = hasOrders ? model.flatPerOrder : 0n;
  const rebuyFlatOrderPaise = hasOrders ? model.flatPerOrder : 0n;
  const sellTotalPaise =
    sellSttPaise + sellExchangePaise + sellGstOnExchangePaise + sellFlatOrderPaise;
  const rebuyTotalPaise =
    rebuySttPaise +
    rebuyExchangePaise +
    rebuyGstOnExchangePaise +
    rebuyStampDutyPaise +
    rebuyFlatOrderPaise;
  const totalPaise = sellTotalPaise + rebuyTotalPaise;
  const result: RoundTripFrictionResult = {
    sellValuePaise,
    rebuyValuePaise,
    sellCharges: {
      sttPaise: sellSttPaise,
      exchangePaise: sellExchangePaise,
      gstOnExchangePaise: sellGstOnExchangePaise,
      flatOrderPaise: sellFlatOrderPaise,
      totalPaise: sellTotalPaise,
    },
    rebuyCharges: {
      sttPaise: rebuySttPaise,
      exchangePaise: rebuyExchangePaise,
      gstOnExchangePaise: rebuyGstOnExchangePaise,
      stampDutyPaise: rebuyStampDutyPaise,
      flatOrderPaise: rebuyFlatOrderPaise,
      totalPaise: rebuyTotalPaise,
    },
    totalPaise,
  };

  const auditBuilder = new AuditBuilder().addStep({
    stepId: 'HARVEST.FRICTION.ROUND_TRIP',
    ruleId: 'SPR-11',
    statuteRef: null,
    description: 'Estimate friction for one sale order and one rebuy order using the supplied model.',
    inputs: {
      units: input.units.toString(),
      pricePerUnitPaise: input.pricePerUnitPaise.toString(),
      sellValuePaise: sellValuePaise.toString(),
      rebuyValuePaise: rebuyValuePaise.toString(),
      sttSellPpm: model.sttSell.toString(),
      sttBuyPpm: model.sttBuy.toString(),
      exchangeBothPpm: model.exchangeBoth.toString(),
      gstOnExchangeBps: model.gstOnExchange.toString(),
      stampBuyPpm: model.stampBuy.toString(),
      flatPerOrderPaise: model.flatPerOrder.toString(),
      modelLabel: model.label,
      modelSource: model.source,
      modelAsOfDate: model.asOfDate,
      illustrative: model.illustrative.toString(),
    },
    formula:
      'per entry: STT + exchange + GST(exchange); rebuy also adds stamp duty; each actual order adds flatPerOrder; each rate charge uses half-even rounding',
    result: `sell=${sellTotalPaise};rebuy=${rebuyTotalPaise};roundTrip=${totalPaise}`,
    verified: false,
  });

  return { status: 'OK', result, auditSteps: auditBuilder.build() };
}
