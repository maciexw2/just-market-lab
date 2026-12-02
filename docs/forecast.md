# Forecast algorithm

## Inputs and fit

The model predicts the next session's log return. If every session has an adjusted close, the model uses that series and scales it to match the latest displayed close. Otherwise it uses the original closes.

Inputs are the latest log return, its five-session average, the relative distance from SMA20, Wilder's RSI14 centered at 50, the MACD histogram divided by price, and 20-session return volatility.

The ridge regression fits up to 252 training rows, standardizes inputs using those rows, and applies an L2 penalty of 12. The estimate blends 55% of the regression output, 25% of the mean log return over up to 60 sessions, and 20% zero return. The model clips that estimate to ± the larger of 0.001 and 0.65 times daily volatility. With fewer than eight training rows, it uses 35% of the mean log return.

## Projection and uncertainty

Each step computes the next price as the previous price times `exp(predicted log return)`. The model appends that price and recalculates the inputs for the next step. Forecast dates skip weekends. Exchange holidays are treated as weekdays.

At step `h`, the approximate 95% range multiplies the estimate by `exp(±1.96 × sigma × sqrt(h))`. The value of `sigma` is the largest of current daily volatility, one-step log-return RMSE from up to 30 recent test windows, and 0.001. The range is pointwise and its coverage has not been calibrated.

![Model panel showing the estimate and both bounds in a rotatable 3D view](screenshots/model.webp)

## Backtest

The app refits the model at up to 20 recent dates using data available up to each date. It compares each forecast with the observed price at the end of the selected horizon and reports mean absolute error (MAE) and root mean squared error (RMSE). The benchmark holds the starting close constant and reports MAE over the same dates. Test windows may overlap.

[Forecast implementation](../src/lib/forecast)
