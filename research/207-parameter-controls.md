# When does the Renderer need to tell the App about a selection?

A user picks a chart style. Should it survive a data refresh? What if the user saves the chart or opens it again?

The App owns the arguments used to refresh and save a chart. **The Renderer needs to tell the App about a selection when only the Renderer sees it and the App must reproduce it.** Keeping a selection on the same render handle is enough for a local display change.

## Which controls need an event?

| Control | Who keeps the selection? | Does the App need a new event? |
| --- | --- | --- |
| Chart form and style (showcase panel 38) | The App keeps the form and style, applying line settings to lines and bar corners to bars. | No. The App already knows the selection. |
| Service latency (showcase panel 37) | The App keeps the top count, scale, SLO and highlighted service. It ranks fresh data by maximum and matches the service by identity because series order can change. | No. The App already knows the selection. |
| Legend visibility | The Renderer reapplies matching overrides on the same handle under `renderer.35`. | No. Visibility stays local to the handle. |
| Proposed Renderer preset picker | The draft picker keeps the preset name on the handle. | Only if the App must use the pick in a Source call, save or new handle. |

## How the dashboard defines the controls

Both showcase panels in [#207](https://github.com/grafana/viz-contract/issues/207) can use the existing API. On each selection or refresh, the App compiles the current choices against the latest frames and calls `handle.update(spec)`. A new authored spec or reload resets the controls to defaults.

These shortened examples show each panel’s `options.spec` in the showcase dashboard. The App reads this JSON. The Renderer receives the compiled result.

**Requests per service (38).** The chart form selects the mark. The preset menu appears only for lines. Here, `smooth` is a local style choice that the App translates into line settings.

```json
{
  "version": "v0alpha1",
  "params": [
    { "id": "form", "type": "enum", "values": ["line", "area", "bar"], "default": "line" },
    {
      "id": "look", "type": "enum", "values": ["default", "smooth"],
      "when": { "param": "form", "values": ["line"] }
    }
  ],
  "layers": [{ "mark": { "param": "form" }, "preset": { "param": "look" } }]
}
```

**Service latency (37).** If the user picks the top service, a log axis and an SLO of 80, the App ranks the services again on refresh. The winner can change while the axis and threshold stay the same.

```json
{
  "version": "v0alpha1",
  "params": [
    { "id": "top", "type": "range", "min": 1, "max": 8, "step": 1, "default": 4 },
    { "id": "scale", "type": "enum", "values": ["linear", "log"], "fieldConfig": "custom.scaleDistribution.type" },
    { "id": "slo", "type": "range", "min": 20, "max": 120, "step": 5, "default": 80, "fieldConfig": "thresholds" },
    { "id": "focus", "type": "field", "highlight": true }
  ],
  "layers": [{ "mark": "line", "top": { "count": { "param": "top" }, "by": "max" } }]
}
```

## Why the preset picker differs

The draft picker reapplies a compatible preset on refresh without notifying the App. The App cannot recover the preset name from resolved settings, and a refresh request currently carries only a cause or time range. To reproduce the pick, the App needs the chart and preset name. [Issue #183](https://github.com/grafana/viz-contract/issues/183) tracks how to communicate that choice.

Precedence also matters. The draft picker lets presets override explicit settings. The Source gives explicit options and field defaults priority. Replaying the same name can therefore produce a different chart.

[Preset resolution](../1-tool.md) · [Refresh arguments](../5-refresh.md) · [Picker spike](https://github.com/grafana/dataviz/pull/1088) · [Pick and update handlers](https://github.com/grafana/dataviz/blob/f0543a2d/plugins/packages/%40plugins/grafana-echarts/src/renderer/handle.tsx)

## What we verified

A Jest/jsdom probe used dataViz Renderer `7356e4d2`, contract `69ae219` and synthetic data from `smoke-timeseries`.

- Updating the same handle drew a smooth line, then bars. The [catalogue implementation](https://github.com/grafana/dataviz/pull/1087) has no named timeseries presets, so the probe used explicit settings.
- Changing which service had the highest maximum switched the displayed series from `api-0` to `api-1`. The log axis and SLO line at 80 persisted.
- The [legend integration tests](https://github.com/grafana/dataViz/blob/7356e4d2/plugins/packages/%40plugins/grafana-echarts/src/renderer/legend.integration.test.tsx) confirmed that an isolated route stayed isolated after refresh without sending visibility overrides to the App.

We traced the draft picker in source on a separate revision. The probe did not exercise live Source preset lookup, the full showcase UI or service highlighting.
