# T-073 preset golden review packet

Review status: candidate outputs awaiting Claude and Raj review before golden files are committed.

All money is integer paise; rates use basis points. Results are engine-generated. Each file includes full solver results, a canonical input hash, a complete audit-trace hash and the rules whose audit steps remain unverified.

Regenerate deliberately with UPDATE_PRESET_GOLDENS=1 and the preset-goldens Vitest file. Ordinary test runs compare candidates byte-for-byte and never rewrite them.

Review the arithmetic, sample assumptions, unsupported cases, unverified provenance and the full JSON files before approval. These files capture current behavior; they do not independently prove statutory correctness.

## PRESET-01: Rs 12.40L CTC - Marginal Relief Cliff

Input SHA-256: `730f130fe9d791c35af3842ef5a7b5b64a5a715ee06b7906c79a54a0c30f015c`

[Full candidate JSON](../../../tests/core/__snapshots__/PRESET-01.golden.json)

- salarySweep: 201 entries.
  Audit: 202 steps; SHA-256 `493675c53cee8deef40cf3e17a7d43900aa9492d1b8add2cf0cd2e366858aea6`; unverified rules: R-108.
- tax: cess=0; effectiveRateBps=0; marginalRelief=0; normalTaxable=116500000; rebate=5650000; regime=NEW; slabTax=5650000; slabTaxAfter=0; specialTax=0; surcharge=0; totalIncome=116500000; totalTax=0.
  Audit: 22 steps; SHA-256 `f0d77abdf47f0e60d3bf8b7c44c76678cadeb6e4a4df0cf04cd699f306217877`; unverified rules: R-101, R-102, R-103, R-104, R-105, SPR-13.
- whatIf: cess=400; effectiveRateBps=1; marginalRelief=5991500; normalTaxable=120010000; rebate=0; regime=NEW; slabTax=6001500; slabTaxAfter=10000; specialTax=0; surcharge=0; totalIncome=120010000; totalTax=10400.
  Audit: 22 steps; SHA-256 `0f927f1318e66c0daedd1aa6985d97b556999127f966a12fe232eeb00d8d7647`; unverified rules: R-101, R-102, R-103, R-104, R-105, SPR-13.

## PRESET-02: Rs 18.5L Bengaluru Engineer + Rs 65L Home Loan

Input SHA-256: `4c3fe412e26113bcc132ab2f2441db9cb3849d613edebc3ea7346d95083f6dca`

[Full candidate JSON](../../../tests/core/__snapshots__/PRESET-02.golden.json)

- scenarios: emiReduction: netPosition=-420945819; newEmi=0; totalInterest=484662874; horizon=2031-04-05; indexDeployment: gross=154874145; netPosition=-419775320; taxOnExit=2908639; tenureReduction: netPosition=-421879664; payoffDate=2037-02-05; totalInterest=356662653; winner=INDEX.
  Audit: 2545 steps; SHA-256 `342f78eb95eb69957dfafaaa8f528134718bd562fdc8f1a2887eb4ea4d684162`; unverified rules: R-101, R-102, R-103, R-104, R-105, R-106, R-303, SPR-13.
- schedule.HOME: payoffDate=2045-11-05; totalInterest=711845127.
  Audit: 707 steps; SHA-256 `025c55624d3310fea8ddd223583e53e6f70437dfa6eea6c9d3fa5899c7ed0b9d`; unverified rules: none.
- taxComparison: breakEvenDeductionPaise=4700000; new: cess=620000; effectiveRateBps=908; marginalRelief=0; normalTaxable=177500000; rebate=0; regime=NEW; slabTax=15500000; slabTaxAfter=15500000; specialTax=0; surcharge=0; totalIncome=177500000; totalTax=16120000; old: cess=675600; effectiveRateBps=1479; marginalRelief=0; normalTaxable=118800000; rebate=0; regime=OLD; slabTax=16890000; slabTaxAfter=16890000; specialTax=0; surcharge=0; totalIncome=118800000; totalTax=17565600; recommended=NEW; savings=1445600.
  Audit: 47 steps; SHA-256 `32b8cdec5c4156595ff7f2e7201a1bcbbfb8fbe8ade20557538812d86eda2637`; unverified rules: R-101, R-102, R-103, R-104, R-105, R-106, R-107, SPR-13.

## PRESET-03: Rs 28L Old vs New + Employer NPS Optimizer

Input SHA-256: `731a39b3684d0bf2dfac0bd9603622164ac44a03954dd2f4c4d17649ac8dea1c`

[Full candidate JSON](../../../tests/core/__snapshots__/PRESET-03.golden.json)

- newNps: cess=1354800; effectiveRateBps=1393; marginalRelief=0; normalTaxable=252900000; rebate=0; regime=NEW; slabTax=33870000; slabTaxAfter=33870000; specialTax=0; surcharge=0; totalIncome=252900000; totalTax=35224800.
  Audit: 22 steps; SHA-256 `bd773d9d9bc6b485149a4363c8ef6e51b9674256792bb698ce2923ecafd1586a`; unverified rules: R-101, R-102, R-103, R-104, R-105, SPR-13.
- oldNps: cess=1932000; effectiveRateBps=2248; marginalRelief=0; normalTaxable=223500000; rebate=0; regime=OLD; slabTax=48300000; slabTaxAfter=48300000; specialTax=0; surcharge=0; totalIncome=223500000; totalTax=50232000.
  Audit: 22 steps; SHA-256 `ceaaf991b8393000d617d59a890440efbe9f23508603b3dac4d7aeff735d7aae`; unverified rules: R-104, R-105, R-106, SPR-13.
- taxComparison: breakEvenDeductionPaise=48200000; new: cess=1354800; effectiveRateBps=1393; marginalRelief=0; normalTaxable=252900000; rebate=0; regime=NEW; slabTax=33870000; slabTaxAfter=33870000; specialTax=0; surcharge=0; totalIncome=252900000; totalTax=35224800; old: cess=1932000; effectiveRateBps=2248; marginalRelief=0; normalTaxable=223500000; rebate=0; regime=OLD; slabTax=48300000; slabTaxAfter=48300000; specialTax=0; surcharge=0; totalIncome=223500000; totalTax=50232000; recommended=NEW; savings=15007200.
  Audit: 47 steps; SHA-256 `0eecb2b17bf956b3fd2f4c1b07b576d619f50852d38406b7bdc46f6acecd4d11`; unverified rules: R-101, R-102, R-103, R-104, R-105, R-106, R-107, SPR-13.

## PRESET-04: Pre-March Rs 1.25L LTCG and Loss Harvest

Input SHA-256: `d5152e1928af661957576b46503a960f127757f4beb3e37534e0f8ef5a90439a`

[Full candidate JSON](../../../tests/core/__snapshots__/PRESET-04.golden.json)

- harvest: friction=31980; netBenefit=51737; taxAfter=956283; taxBefore=1040000.
  Audit: 61 steps; SHA-256 `67496de8a7ef5b4fdb1222827ea93a768acabace1ca1f82dbf1bce85c76f4a46`; unverified rules: R-101, R-102, R-103, R-104, R-105, R-202, R-203, SPR-06, SPR-11, SPR-13.
- tax: cess=0; effectiveRateBps=0; marginalRelief=0; normalTaxable=82500000; rebate=2250000; regime=NEW; slabTax=2250000; slabTaxAfter=0; specialTax=0; surcharge=0; totalIncome=82500000; totalTax=0.
  Audit: 22 steps; SHA-256 `fc297a44d75b2ce5ea1d3de66623ec19acee03a25498ef2ffd6e16269143b135`; unverified rules: R-101, R-102, R-103, R-104, R-105, SPR-13.

## PRESET-05: Multi-Loan Avalanche vs Snowball

Input SHA-256: `388dfc40dc6f3771d8008541ac5c46b1553a65fd3e7587d238d9c37ef257e34d`

[Full candidate JSON](../../../tests/core/__snapshots__/PRESET-05.golden.json)

- avalanche: payoffDate=2032-10-05; strategy=AVALANCHE; totalInterest=153768247; unusedCash=1342189033.
  Audit: 619 steps; SHA-256 `31db18b2c06080e3d6b776843d0504b25e4be94a93c1f9ab455c5513d50ab0ce`; unverified rules: none.
- scenarios: emiReduction: netPosition=-135247139; newEmi=0; totalInterest=252409816; horizon=2031-04-05; indexDeployment: gross=220296177; netPosition=-137767059; taxOnExit=4363638; tenureReduction: netPosition=-135231669; payoffDate=2035-06-05; totalInterest=209115922; winner=TENURE.
  Audit: 2588 steps; SHA-256 `c175d7b5a9d6d8c05fcc62952349cb9f1cf1a989bb38b49cecc9de10bf52e153`; unverified rules: R-101, R-102, R-103, R-104, R-105, R-303, SPR-13.
- schedule.CAR: payoffDate=2031-04-05; totalInterest=15731764.
  Audit: 182 steps; SHA-256 `430a41b34ba7c9bf23781dacd7c2823d7785e269690eb8f5882bdaae11c0d1ea`; unverified rules: none.
- schedule.HOME: payoffDate=2046-04-05; totalInterest=442468150.
  Audit: 722 steps; SHA-256 `e64b9d304c82cebe98d5aaa40cc7f5245c2adbc39368c6b584d49a88c940ca27`; unverified rules: none.
- schedule.PERSONAL: payoffDate=2029-04-05; totalInterest=6728770.
  Audit: 110 steps; SHA-256 `d5ccbdc9f0c609296a990d7b286ebf2257676a71e52c3bf1df7d361016c0d25b`; unverified rules: none.
- snowball: payoffDate=2032-10-05; strategy=SNOWBALL; totalInterest=153768247; unusedCash=1342189033.
  Audit: 619 steps; SHA-256 `b6daf2e2551511851f9d7dc9f940d65f730ef94bc8da9068ffe90a35d0106aeb`; unverified rules: none.
- tax: cess=0; effectiveRateBps=0; marginalRelief=0; normalTaxable=0; rebate=0; regime=NEW; slabTax=0; slabTaxAfter=0; specialTax=0; surcharge=0; totalIncome=0; totalTax=0.
  Audit: 22 steps; SHA-256 `7f96a0f90ca1befc1d6d42bde107ab850b3494eec7b485c47d931a9967e85fe5`; unverified rules: R-101, R-102, R-103, R-104, R-105, SPR-13.

