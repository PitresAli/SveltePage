<script>
    import { page } from "$app/state";
    import { MyProjects } from "$lib/projects";

    const project = MyProjects.find(p => p.title === page.params.projectpage)
</script>


{#if project}

  <div class="mx-auto max-w-4xl bg-slate-800 text-white p-10 rounded-2xl border border-slate-700 shadow-xl space-y-6">
    <div class="space-y-2">
      <h1 class="text-3xl font-bold">{project.title}</h1>
      <p class="text-base text-slate-300">{project.description}</p>
      <img 
        src={project.image} 
        alt="Screenshot of {project.title}" 
        class="block max-w-full h-auto object-center rounded-[15px] border border-slate-700 shadow-xl"
/>
    </div>
    <div class="bg-slate-900/50 p-6 rounded-xl border border-slate-700 space-y-2">
      <h2 class="text-xl font-semibold">Project Details</h2>
      <p>Year: {project.year}</p>
    </div>
        <a href="/projects" class=" inline-block bg-blue-500 border border-blue-400 p-2 rounded-full px-5 hover:scale-90 transition-transform"
    >Back</a>
  </div>
{:else}
<div class="mx-auto max-w-4xl bg-slate-800 text-white p-10 rounded-2xl border border-slate-700 shadow-xl space-y-6">
    <h1 class="text-3xl font-bold">Project not Found!</h1>
    <a href="/projects" class=" inline-block bg-blue-500 border border-blue-400 p-2 rounded-full px-5 hover:scale-90 transition-transform"
    >Back</a>
</div>
{/if}