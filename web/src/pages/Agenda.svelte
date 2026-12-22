<script>
  import { S } from '../lib/store.svelte.js';
  import Detail from '../components/Detail.svelte';
  import Month from '../components/Month.svelte';
  import Sect from '../components/Sect.svelte';
  import TodoList from '../components/TodoList.svelte';
</script>
<Detail title="Calendario" wide>
  <Month />
  {#if S.todo?.enabled !== false}<Sect icon="check" title="Da fare" color="var(--org-t)" /><TodoList />{/if}
</Detail>
