import json
import os
import sys
import traceback

os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")
os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")

import numpy as np
import timesfm


def round_list(arr):
    if arr is None:
        return []
    return [round(float(x), 2) for x in np.asarray(arr).tolist()]


def score_holdout(actuals: np.ndarray, preds: np.ndarray):
    diff = preds - actuals
    mse = float(np.mean(diff ** 2))
    correct = 0
    total = max(0, len(actuals) - 1)
    for i in range(1, len(actuals)):
        a_dir = actuals[i] - actuals[i - 1]
        p_dir = preds[i] - preds[i - 1]
        if (a_dir >= 0 and p_dir >= 0) or (a_dir < 0 and p_dir < 0):
            correct += 1
    dir_acc = (correct / total) if total > 0 else 0.5
    return mse, dir_acc


def to_cov_array(cov_list, expected_len: int):
    if not cov_list or not isinstance(cov_list, list):
        return None
    arr = np.asarray(cov_list, dtype=np.float32)
    if arr.ndim == 1:
        arr = arr[None, :]
    if arr.ndim != 2 or arr.shape[1] != expected_len or arr.shape[0] == 0:
        return None
    if not np.all(np.isfinite(arr)):
        arr = np.nan_to_num(arr, nan=0.0, posinf=0.0, neginf=0.0)
    return arr


def main():
    forecaster = timesfm.TimesFM3Forecaster.from_pretrained("google/timesfm-3.0-pytorch")
    print(json.dumps({"ready": True, "device": str(forecaster.device)}), flush=True)

    for raw_line in sys.stdin:
        line = raw_line.strip()
        if not line:
            continue
        req_id = None
        try:
            req = json.loads(line)
            req_id = req.get("id")
            train = req.get("train") or []
            full = req.get("full") or []
            test_actuals_raw = req.get("testActuals") or []
            test_horizon = int(req.get("testHorizon") or 0)
            future_horizon = int(req.get("futureHorizon") or 0)

            train_cov = to_cov_array(req.get("trainCovariates"), len(train))
            full_cov = to_cov_array(req.get("fullCovariates"), len(full))

            selected_mode = "close_only"
            test_preds = []

            if test_horizon > 0 and len(train) >= 8:
                train_arr = np.asarray(train, dtype=np.float32)
                out_uni = forecaster.predict(
                    context=train_arr,
                    horizon=test_horizon,
                    return_quantiles=False,
                    make_positive=True,
                )
                preds_uni = np.asarray(out_uni.forecast, dtype=np.float32)
                chosen_preds = preds_uni

                if train_cov is not None and len(test_actuals_raw) == test_horizon:
                    out_multi = forecaster.predict(
                        context=train_arr,
                        horizon=test_horizon,
                        past_only_covariates=train_cov,
                        return_quantiles=False,
                        make_positive=True,
                    )
                    preds_multi = np.asarray(out_multi.forecast, dtype=np.float32)
                    actuals_arr = np.asarray(test_actuals_raw, dtype=np.float32)

                    mse_uni, dir_uni = score_holdout(actuals_arr, preds_uni)
                    mse_multi, dir_multi = score_holdout(actuals_arr, preds_multi)

                    # Pick lower MSE; if within 2% relative MSE, break tie by directional accuracy
                    near_tie = abs(mse_multi - mse_uni) <= 0.02 * max(mse_uni, 1e-6)
                    if (not near_tie and mse_multi < mse_uni) or (near_tie and dir_multi > dir_uni):
                        selected_mode = "close+vol+rng"
                        chosen_preds = preds_multi

                test_preds = round_list(chosen_preds)

            future_preds = []
            future_lower = []
            future_upper = []
            if future_horizon > 0 and len(full) >= 8:
                full_arr = np.asarray(full, dtype=np.float32)
                use_cov = full_cov if (selected_mode == "close+vol+rng" and full_cov is not None) else None
                fut_out = forecaster.predict(
                    context=full_arr,
                    horizon=future_horizon,
                    past_only_covariates=use_cov,
                    return_quantiles=True,
                    make_positive=True,
                )
                future_preds = round_list(fut_out.forecast)
                if fut_out.quantiles is not None and fut_out.quantiles.ndim == 2 and fut_out.quantiles.shape[1] >= 2:
                    future_lower = round_list(fut_out.quantiles[:, 0])
                    future_upper = round_list(fut_out.quantiles[:, -1])
                else:
                    future_lower = list(future_preds)
                    future_upper = list(future_preds)

            print(
                json.dumps(
                    {
                        "id": req_id,
                        "ok": True,
                        "device": str(forecaster.device),
                        "selectedMode": selected_mode,
                        "testPredictions": test_preds,
                        "futurePredictions": future_preds,
                        "futureLower": future_lower,
                        "futureUpper": future_upper,
                    }
                ),
                flush=True,
            )
        except Exception as exc:
            print(
                json.dumps(
                    {
                        "id": req_id,
                        "ok": False,
                        "error": str(exc),
                        "trace": traceback.format_exc(),
                    }
                ),
                flush=True,
            )


if __name__ == "__main__":
    main()
