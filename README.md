# LoopBench

If the controller output is already at 100%, what happens to the integral term?

It can keep increasing. So even when the process reaches the setpoint, the controller can take a while to back off. It's much easier to see this on a graph. I put the controller and the process on the same plot so you can see exactly when it happens.

**[Try LoopBench in your browser](https://anikeithonfire-hue.github.io/loopbench/)** or download the repository and open **index.html** offline. The simulation runs locally.

## Reproduce a windup experiment

[Open the comparison with both curves already plotted](https://anikeithonfire-hue.github.io/loopbench/#windup). The purple dashed line is the protected controller. Reset returns to the standard settings. To set up the comparison yourself, follow these steps.

1. Start with **Reset**, then set integral time to **3 s**.
2. Choose **Save baseline** with anti-windup enabled.
3. Clear **Anti-windup**. The dashed purple line keeps the earlier process response visible.
4. Move the dead-time slider to compare both controllers under the new process. **Export CSV** saves all 1,801 current samples.

| Setting | Overshoot | Time at output limit | Integrated absolute error |
|---|---:|---:|---:|
| Conditional integration | 15.1% | 4.9 s | 561.3 unit·s |
| Unrestricted integration | 51.8% | 43.7 s | 1,088.2 unit·s |

These values apply to the specified experiment. A different process or controller changes the result.

## Model

The simulation starts at equilibrium with output and process value both 25. The target steps to 70 at 10 seconds. A sustained negative input load begins at 90 seconds. The process has unit gain, a transport delay and a single time constant.

```math
y_{k+1}= y_k + (1-e^{-\Delta t/\tau})(u_{k-m}+d_k-y_k)
```

The update is exact for a constant input over each 0.1 s sample. Delay is rounded to the nearest sample. The controller uses a bias of 25, proportional error, integral accumulation and a filtered derivative on measurement with filter time Td/8. With conditional integration, an increment that drives the proposed output farther into saturation is skipped. Setting Ti to zero disables integration. The actuator is limited to 0–100. A load above 30 makes the final target unreachable.

**Overshoot** is measured relative to the 45-unit change before the disturbance. **Travel** sums absolute output movement. **IAE** integrates absolute error across 180 seconds. The trace uses normalized units. CSV columns are time, setpoint, process value, controller output, load and integral term.

## Verify

```sh
node --test
```

[The numerical core](engine.js) is separate from [the interface](app.js). Tests check transport delay, a closed-form first-order response, disturbance rejection, windup, saturation, parameter validation and CSV length. This educational model has no hardware interface.
