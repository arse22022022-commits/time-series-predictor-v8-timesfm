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
            test_horizon = int(req.get("testHorizon") or 0)
            future_horizon = int(req.get("futureHorizon") or 0)

            test_preds = []
            if test_horizon > 0 and len(train) >= 8:
                train_arr = np.asarray(train, dtype=np.float32)
                test_out = forecaster.predict(
                    context=train_arr,
                    horizon=test_horizon,
                    return_quantiles=False,
                    make_positive=True,
                )
                test_preds = round_list(test_out.forecast)

            future_preds = []
            future_lower = []
            future_upper = []
            if future_horizon > 0 and len(full) >= 8:
                full_arr = np.asarray(full, dtype=np.float32)
                fut_out = forecaster.predict(
                    context=full_arr,
                    horizon=future_horizon,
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
