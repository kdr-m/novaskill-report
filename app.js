"use strict";

const report = {
  months: [
    { name: "Июнь", warm: 92, hot: 9 },
    { name: "Июль", warm: 127, hot: 14 },
    { name: "Август", warm: 176, hot: 18 },
  ],
  evening: 64,
  launch: { average: 420, peak: 690, hotPeak: 86 },
  speed: { median: "8 ч 40 мин", quick: 6, threeHours: 34, automation: 65 },
  funnels: {
    warm: { name: "Тёплые контакты", values: [100, 64, 18, 7] },
    hot: { name: "Горячие заявки", values: [100, 82, 61, 43] },
  },
  outsourcing: [
    [12, "в штате подрядчика"],
    [9.2, "в среднем в смене"],
    [96, "попыток звонка / менеджер в день"],
    [118, "сообщений / менеджер в день"],
    ["128 мин", "телефон с гудками / менеджер в день"],
    ["6,2 ч", "активности / менеджер в день"],
  ],
  staffing: { dailyWork: 48, shiftWork: 7, daysOpen: 7, sixDayShifts: 6, fiveDayShifts: 5 },
};

const byId = (id) => document.getElementById(id);
const format = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 }).format;
const percent = (value) => `${format(value)}%`;

function writeValues(values) {
  Object.entries(values).forEach(([name, value]) => {
    document.querySelectorAll(`[data-value="${name}"]`).forEach((element) => {
      element.textContent = value;
    });
  });
}

function updateButtons(group, attribute, value) {
  group.querySelectorAll(`button[data-${attribute}]`).forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset[attribute] === String(value)));
  });
}

function growth(value, base) {
  return `+${percent(Math.round((value / base - 1) * 100))}`;
}

function makeChart(element, metric, scale) {
  report.months.forEach((month) => {
    const item = document.createElement("li");
    item.innerHTML = `
      <div class="chart-column">
        <span class="chart-value">${month[metric]}</span>
        <span class="chart-bar" style="height: ${month[metric] / scale * 100}px" aria-hidden="true"></span>
      </div>
      <span class="chart-label">${month.name}</span>`;
    element.append(item);
  });
}

function renderPeriod(index) {
  const month = report.months[index];
  const june = report.months[0];

  for (const metric of ["warm", "hot"]) {
    byId(`${metric}-kpi`).textContent = month[metric];
    byId(`${metric}-change`).textContent = index === 0 ? "База сравнения" : `${growth(month[metric], june[metric])} к июню`;
    Array.from(byId(`${metric}-chart`).children).forEach((item, position) => {
      item.setAttribute("aria-current", String(position === index));
    });
  }

  byId("period-note").textContent = `${month.name} 2026 · помесячно доступны показатели потока.`;
  byId("chart-month").textContent = month.name;
  updateButtons(byId("period-controls"), "period", index);
}

const funnelSteps = [
  "Вход в воронку",
  "Начали диалог",
  "Оформили заказ / внесли деньги",
  "Полностью оплатили за 14 дней",
];

function renderFunnel(type) {
  const funnel = report.funnels[type];
  byId("funnel-type").textContent = funnel.name;
  byId("funnel-chart").innerHTML = funnel.values.map((value, index) => `
    <li>
      <span>${funnelSteps[index]}</span>
      <div class="track" aria-hidden="true"><div class="fill" style="width: ${value}%"></div></div>
      <span class="number">${percent(value)}</span>
    </li>`).join("");
  byId("funnel-paid").textContent = percent(funnel.values.at(-1));
  byId("funnel-summary").textContent = type === "warm"
    ? `${funnel.values.at(-1)} из 100 тёплых контактов. Среди горячих заявок — ${report.funnels.hot.values.at(-1)} из 100.`
    : `${funnel.values.at(-1)} из 100 горячих заявок. Среди тёплых контактов — ${report.funnels.warm.values.at(-1)} из 100.`;
  updateButtons(byId("funnel-controls"), "funnel", type);
}

const { dailyWork, shiftWork, daysOpen, sixDayShifts, fiveDayShifts } = report.staffing;
const minimum = Math.ceil(dailyWork / shiftWork);
const weeklyNeed = minimum * daysOpen;
const sixStaff = Math.ceil(weeklyNeed / sixDayShifts);
const fiveStaff = Math.ceil(weeklyNeed / fiveDayShifts);
const shiftInput = byId("shift-size");
const reserveInput = byId("reserve-size");
const maxCapacity = Number(shiftInput.max) * shiftWork;

function renderShift() {
  const staff = Number(shiftInput.value);
  const capacity = staff * shiftWork;
  const balance = capacity - dailyWork;
  const state = staff < minimum ? "deficit" : staff === minimum ? "balance" : "reserve";
  const labels = { deficit: "Дефицит", balance: "Баланс", reserve: "Резерв" };

  byId("shift-count").value = staff;
  byId("shift-status").textContent = labels[state];
  byId("shift-status").dataset.state = state;
  byId("load-each").textContent = `${format(dailyWork / staff)} ч`;
  byId("shift-capacity").textContent = `${capacity} ч`;
  const signedBalance = balance < 0 ? `−${Math.abs(balance)}` : balance > 0 ? `+${balance}` : "0";
  byId("shift-balance").textContent = `${signedBalance} ч`;
  byId("capacity-fill").style.width = `${capacity / maxCapacity * 100}%`;
  byId("capacity-fill").parentElement.dataset.state = state;
  byId("shift-message").textContent = balance < 0
    ? `Для базовой нагрузки не хватает ${Math.abs(balance)} ч в день.`
    : `Базовая нагрузка покрыта. Запас мощности — ${balance} ч в день.`;

  byId("shift-minus").disabled = staff === Number(shiftInput.min);
  byId("shift-plus").disabled = staff === Number(shiftInput.max);
}

function renderReserve() {
  const reserve = Number(reserveInput.value);
  const availability = 1 - reserve / 100;
  const availableShiftsPerPerson = fiveDayShifts * availability;
  const target = Math.ceil(weeklyNeed / availableShiftsPerPerson);

  byId("reserve-percent").value = percent(reserve);
  reserveInput.setAttribute("aria-valuetext", `${reserve} процентов`);
  byId("reserve-formula").textContent = `${weeklyNeed} ÷ (${fiveDayShifts} × ${format(availability)}) = ${format(weeklyNeed / availableShiftsPerPerson)} → ${target}`;
  byId("reserve-details").textContent = `${target} × ${fiveDayShifts} = ${target * fiveDayShifts} плановых смен в неделю. При доступности ${100 - reserve}% ожидаем ${format(target * availableShiftsPerPerson)}, нужно ${weeklyNeed}.`;
  writeValues({ target });
}

function listenToButtons(group, attribute, render) {
  group.addEventListener("click", (event) => {
    const button = event.target.closest(`button[data-${attribute}]`);
    if (button) render(button.dataset[attribute]);
  });
}

const june = report.months[0];
const august = report.months.at(-1);
writeValues({
  touch: report.speed.median,
  quick: percent(report.speed.quick),
  threeHours: percent(report.speed.threeHours),
  automation: percent(report.speed.automation),
  evening: percent(report.evening),
  otherHours: percent(100 - report.evening),
  augustRatio: format(Math.round(august.warm / august.hot * 10) / 10),
  launchAverage: report.launch.average,
  launchPeak: report.launch.peak,
  launchHotPeak: report.launch.hotPeak,
  minimum,
  dailyWork,
  shiftWork,
  rawMinimum: format(dailyWork / shiftWork),
  weeklyNeed,
  sixStaff,
  fiveStaff,
});
const meterValues = { evening: report.evening, quick: report.speed.quick, threeHours: report.speed.threeHours };
document.querySelectorAll("[data-meter]").forEach((element) => {
  element.style.width = `${meterValues[element.dataset.meter]}%`;
});

byId("flow-change").textContent = `С июня по август: ${growth(august.warm, june.warm)} тёплых контактов и ${growth(august.hot, june.hot)} горячих заявок в день.`;
byId("six-formula").textContent = `${weeklyNeed} ÷ ${sixDayShifts} = ${format(weeklyNeed / sixDayShifts)} → ${sixStaff}`;
byId("five-formula").textContent = `${weeklyNeed} ÷ ${fiveDayShifts} = ${format(weeklyNeed / fiveDayShifts)} → ${fiveStaff}`;
byId("capacity-marker").style.left = `${dailyWork / maxCapacity * 100}%`;
byId("capacity-max").textContent = `${maxCapacity} ч`;
byId("outsourcing-grid").innerHTML = report.outsourcing.map(([value, label]) => `
  <div><dt>${label}</dt><dd class="number">${typeof value === "number" ? format(value) : value}</dd></div>`).join("");

makeChart(byId("warm-chart"), "warm", 200);
makeChart(byId("hot-chart"), "hot", 20);
renderPeriod(2);
renderFunnel("warm");
renderShift();
renderReserve();

listenToButtons(byId("period-controls"), "period", (period) => renderPeriod(Number(period)));
listenToButtons(byId("funnel-controls"), "funnel", renderFunnel);
shiftInput.addEventListener("input", renderShift);
reserveInput.addEventListener("input", renderReserve);
byId("shift-minus").addEventListener("click", () => {
  shiftInput.stepDown();
  renderShift();
});
byId("shift-plus").addEventListener("click", () => {
  shiftInput.stepUp();
  renderShift();
});
