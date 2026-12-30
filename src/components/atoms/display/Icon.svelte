<script lang="ts">
import CanonicalIcon from "@/shared/ui/atoms/Icon.svelte";
import type { IconProps } from "@/shared/ui/atoms/Icon.svelte";

// Transitional wrapper: the single Icon implementation lives in shared/ui/atoms.
let props: IconProps & Record<string, unknown> = $props();
</script>

<CanonicalIcon {...props} />
