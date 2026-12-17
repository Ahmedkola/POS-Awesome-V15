<template>
	<section class="dashboard-card dashboard-chart">
		<div class="dashboard-card__header">
			<div>
				<h2 class="text-subtitle-1 font-weight-bold">{{ title }}</h2>
				<p class="chart-caption">{{ subtitle }}</p>
			</div>
			<v-icon color="primary" size="20">{{
				kind === "line" ? "mdi-chart-line" : "mdi-chart-bar"
			}}</v-icon>
		</div>
		<template v-if="points.length">
			<div class="chart-readout" aria-live="polite">
				<span>{{ activePoint.label }}</span>
				<strong>{{ formatMoney(activePoint.value) }}</strong>
			</div>
			<svg class="dashboard-chart__plot" viewBox="0 0 640 230" role="img" :aria-label="title">
				<g v-for="tick in ticks" :key="tick.y" class="chart-gridline">
					<line x1="94" x2="618" :y1="tick.y" :y2="tick.y" />
					<text x="82" :y="tick.y + 4" text-anchor="end">{{ compact(tick.value) }}</text>
				</g>
				<line x1="94" x2="618" :y1="zeroY" :y2="zeroY" class="chart-zero" />
				<template v-if="kind === 'line'">
					<polygon :points="area" class="chart-area" />
					<polyline :points="line" class="chart-line" />
				</template>
				<g v-for="(point, index) in plotted" :key="index">
					<rect
						v-if="kind === 'bar'"
						:x="point.x - barWidth / 2"
						:y="Math.min(point.y, zeroY)"
						:width="barWidth"
						:height="Math.max(2, Math.abs(zeroY - point.y))"
						rx="4"
						:class="['chart-bar', { 'chart-negative': point.value < 0 }]"
					/>
					<circle
						v-else
						:cx="point.x"
						:cy="point.y"
						:r="activeIndex === index ? 5 : 3"
						class="chart-dot"
					/>
					<rect
						:x="point.x - slotWidth / 2"
						y="14"
						:width="slotWidth"
						height="178"
						fill="transparent"
						tabindex="0"
						role="button"
						:aria-label="`${point.label}: ${formatMoney(point.value)}`"
						@mouseenter="activeIndex = index"
						@focus="activeIndex = index"
						@click="activeIndex = index"
						@keydown.enter="activeIndex = index"
						@keydown.space.prevent="activeIndex = index"
					>
						<title>{{ point.label }}: {{ formatMoney(point.value) }}</title>
					</rect>
					<text
						v-if="
							(index % labelStep === 0 && index < plotted.length - Math.ceil(labelStep / 2)) ||
							index === plotted.length - 1
						"
						:x="point.x"
						y="218"
						text-anchor="middle"
						class="chart-axis-label"
					>
						{{ shortLabel(point.label) }}
					</text>
				</g>
			</svg>
			<details class="chart-data">
				<summary>{{ __("View chart data") }}</summary>
				<table>
					<caption>
						{{
							title
						}}
					</caption>
					<thead>
						<tr>
							<th scope="col">{{ __("Period / method") }}</th>
							<th scope="col">{{ __("Amount") }}</th>
						</tr>
					</thead>
					<tbody>
						<tr v-for="(point, index) in points" :key="index">
							<th scope="row">{{ point.label }}</th>
							<td>{{ formatMoney(point.value) }}</td>
						</tr>
					</tbody>
				</table>
			</details>
		</template>
		<div v-else class="chart-empty">
			<v-icon size="36">mdi-chart-box-outline</v-icon>
			<p>{{ __("No data available for this period.") }}</p>
		</div>
	</section>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";

const props = withDefaults(
	defineProps<{
		title: string;
		subtitle: string;
		points: Array<{ label: string; value: number }>;
		kind?: "line" | "bar";
		formatMoney: (value: number) => string;
	}>(),
	{ kind: "line" },
);
const __ = (value: string) => (window.__ ? window.__(value) : value);
const activeIndex = ref(0);
watch(
	() => props.points,
	() => {
		activeIndex.value = 0;
	},
);
const safePoints = computed(() =>
	props.points.map((point) => ({ ...point, value: Number.isFinite(point.value) ? point.value : 0 })),
);
const activePoint = computed(() => safePoints.value[activeIndex.value] || { label: "", value: 0 });
const bounds = computed(() => {
	const values = safePoints.value.map((point) => point.value);
	return {
		min: Math.min(0, ...values),
		max: Math.max(0, ...values) || (values.some((value) => value < 0) ? 0 : 1),
	};
});
const y = (value: number) => 190 - ((value - bounds.value.min) / (bounds.value.max - bounds.value.min)) * 168;
const zeroY = computed(() => y(0));
const slotWidth = computed(() => 524 / Math.max(1, safePoints.value.length));
const barWidth = computed(() => Math.min(56, slotWidth.value * 0.6));
const plotted = computed(() =>
	safePoints.value.map((point, index) => ({
		...point,
		x: 94 + slotWidth.value * (index + 0.5),
		y: y(point.value),
	})),
);
const line = computed(() => plotted.value.map((point) => `${point.x},${point.y}`).join(" "));
const area = computed(() => {
	const first = plotted.value[0];
	const last = plotted.value[plotted.value.length - 1];
	return first && last ? `${first.x},${zeroY.value} ${line.value} ${last.x},${zeroY.value}` : "";
});
const ticks = computed(() =>
	Array.from({ length: 4 }, (_, index) => {
		const value = bounds.value.min + ((bounds.value.max - bounds.value.min) * index) / 3;
		return { value, y: y(value) };
	}),
);
const labelStep = computed(() => Math.max(1, Math.ceil(props.points.length / 5)));
const compact = (value: number) =>
	new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 }).format(value);
const shortLabel = (label: string) => (label.length > 14 ? `${label.slice(0, 12)}…` : label);
</script>
