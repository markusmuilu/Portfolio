import Row, { Head } from "../components/Row";
import PriceClock from "../components/PriceClock";
import CompareBars from "../components/CompareBars";
import RepoActivity from "../components/RepoActivity";
import "./HomeHeating.css";

const REPO = "https://github.com/markusmuilu/fidelix-modbus-bridge";

const modes = [
  [
    "Price optimised",
    "Holds the zone at its setpoint but chooses when to spend the energy, biasing the heating toward the cheaper hours of the day's Nord Pool spot prices.",
  ],
  [
    "Thermostat",
    "A plain setpoint thermostat that ignores price. This is the layer everything else sits on top of, and what a zone falls back to.",
  ],
  ["Manual", "The zone's heating does what you set it to and stays there. No other controller touches it while the zone is in this mode, apart from the per-phase limit."],
  ["Solar", "Runs on solar surplus, with a configurable allowance for how much grid import is acceptable before it stops."],
];

export default function HomeHeating() {
  return (
    <div className="page">
      <Head>
        <div>
          <h1>Building automation bridge</h1>
          <p className="lede">
            The building's original control computer had failed, leaving one thermostat on the wall for the whole house
            and rooms that could not be kept warm. I built the replacement from scratch: a Raspberry Pi running Home
            Assistant, with the whole control layer written as AppDaemon apps in Python, driving the building's existing
            Fidelix FX-2020 controller over Modbus RTU. It restored independent control of all 24 heating zones and
            shifts the heating into the cheaper hours of the Nord Pool spot price.
          </p>
          <p className="stack-line">Python, Modbus RTU, AppDaemon, Home Assistant, Raspberry Pi. Published as a redacted snapshot.</p>
          <div className="actions">
            <a className="btn" href={REPO} target="_blank" rel="noopener noreferrer">
              Code on GitHub
            </a>
            <a className="btn quiet" href={`${REPO}/tree/main/docs`} target="_blank" rel="noopener noreferrer">
              Write-ups
            </a>
          </div>
        </div>
      </Head>


      <Row label="In numbers" field="sky">
        <ul className="hh-stats">
          <li><b>24</b>heating zones controlled</li>
          <li><b>4</b>control modes per zone</li>
          <li><b>30 s</b>control loop</li>
          <li><b>0.5 °C</b>thermostat hysteresis</li>
        </ul>
      </Row>

      <Row label="Results, autumn 2026" field="surface">
        <div className="hh-results">
          <div>
            <h3 className="row-title">Heating in the cheaper hours</h3>
            <CompareBars
              rows={[
                { label: "Day's average electricity price", value: 11.78 },
                { label: "Average price the heating paid", value: 9.69, strong: true },
              ]}
              max={13}
              format={(v) => `${v.toFixed(2)} c/kWh`}
              caption="6 October to 23 December 2026, with the rooms on price control: 3,384 kWh of heating, 17.8 % cheaper per kWh than buying the same energy at each day's average price, a saving of €70.91. From November the transfer price is lower at night, so part of the saving from then on comes from that cheaper night transfer, not from following the spot price. Prices are spot (with VAT) plus transfer, without electricity tax and the retailer's margin, which are the same in every hour. Autumn and early winter, so not a yearly figure."
            />
          </div>
          <div>
            <h3 className="row-title">Solar forecast for the next day</h3>
            <CompareBars
              rows={[
                { label: "Same as yesterday", value: 0.62 },
                { label: "My forecast", value: 0.28, strong: true },
              ]}
              max={0.65}
              format={(v) => `${v.toFixed(2)} kW`}
              caption="Average hourly error against what the panels actually produced, over 203 daylight hours from 5 to 26 October. The forecast averages two weather models."
            />
          </div>
        </div>
      </Row>

      <Row label="What it works against" sub="live">
        <div className="hh-clock">
          <div className="hh-clock-dial">
            <PriceClock />
          </div>
          <div className="prose">
            <p>
              The Finnish spot price for the next 24 hours, a bar per quarter-hour, fetched live when this page loads.
              The inner ring lights the cheapest third of those hours.
            </p>
            <p>
              The price-optimised mode holds each room at its setpoint but leans its heating into the cheap hours, so it
              never leaves a room cold to chase a low price.
            </p>
          </div>
        </div>
      </Row>

      <Row label="What it replaced">
        <h3 className="row-title">Built from scratch on top of the existing wiring</h3>
        <div className="prose">
          <p>
            The Fidelix FX-2020 and everything wired to it, 24 heating circuits and most of their sensors, were still good. What
            had failed was the Windows CE computer sitting on top of it, and with it per-circuit control of the heating.
            What was left was a single thermostat on the wall governing the whole house. In a house with 24 separately
            wired circuits that is not enough control to keep rooms warm, and they were cold.
          </p>
          <p>
            Replacing the automation itself would have meant rewiring the house. Replacing the computer meant learning to
            speak to the FX-2020 directly. Modbus RTU over a serial line: raw registers, resistive sensor curves read
            through an NTC table, and output cards shared with equipment that must not be disturbed. Fidelix has
            essentially no open-source Home Assistant support, so the register layouts and the read-back procedure had to
            be worked out against the live panel.
          </p>
          <p>
            On top of that sits a Raspberry Pi running Home Assistant, and twenty-one AppDaemon apps in Python: the bridge
            itself, the thermostats, the price optimiser, the mode selector, the solar forecast, a per-phase load limit,
            cost tracking, data loggers, and a watchdog that checks every signal is still arriving. The published
            repository holds six of them: the bridge, the two thermostats, an earlier version of the price optimiser, the
            mode selector and the watchdog.
          </p>
        </div>
      </Row>

      <Row label="Modes" sub="one chosen per zone">
        <p className="prose-lead">
          Each zone picks which controller drives its heating. The choice is the single source of truth, so the
          controllers never fight and a switch you set stays where you set it. The one exception is the per-phase limit,
          which can switch any zone off for 15 minutes when a phase is overloaded.
        </p>
        <ul className="entries">
          {modes.map(([title, body]) => (
            <li className="entry" key={title}>
              <h3>{title}</h3>
              <p>{body}</p>
            </li>
          ))}
        </ul>
      </Row>

      <Row label="What is published" field="surface">
        <div className="prose">
          <p>
            The repository is the real code with the building removed. It is not a library and not a deployable package.
            Zones are numbered, the controller's point tags are neutral, and the serial path, coordinates, addresses,
            tariff rates and credentials are gone. The logic, the structure and the comments are as written.
          </p>
        </div>
      </Row>

      <Row label="The code" sub="live from GitHub">
        <RepoActivity repo="fidelix-modbus-bridge" />
      </Row>

      <Row label="Stack">
        <p className="words-line">
          Python, Modbus RTU, pymodbus, AppDaemon, Home Assistant, Raspberry Pi, Nord Pool spot prices, offline test
          harnesses
        </p>
      </Row>
    </div>
  );
}
