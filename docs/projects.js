/*
  MY PROJECTS
  This is the only file to edit when you add, change or remove a project.
  The crane, the list, the project pages, the menu dots and the skill search all fill in from here.
  The project cards on my GitHub profile use it too, and redraw a minute or two after this file changes.

  To add one: copy a block from { to }, paste it where you want it to appear, and change the text.
  Only "name" and "summary" are needed. Leave out anything you don't have yet.

  {
    name: 'My new project',
    short: 'New project',              // the label on the container, about 12 letters at most
    kind: 'Personal project',
    summary: 'One sentence for the list.',
    about: 'Two or three sentences for the top of its own page.',
    tags: ['Python', 'React'],
    picture: 'my-project.png',         // an image saved in this same folder
    boxes: [
      { title: 'Built with', rows: { App: 'React', Server: 'Flask' } },
      { title: 'Where it is', text: 'What works so far, and what comes next.' },
    ],
    links: [{ label: 'See the code', url: 'https://github.com/...' }],
    search: 'extra words people might look for',
  },
*/
window.PROJECTS = [
  {
    id: 'flowchart',
    name: 'Photo to flowchart',
    short: 'Flowchart',
    kind: 'Honours project, due April 2027',
    summary: 'Several AI models read a photo of a hand-drawn flowchart, and a majority vote merges their answers.',
    about: 'One photo of a hand-drawn flowchart goes through several recognition models. I line up what each one saw and merge the answers by majority vote. The parts they disagreed on stay marked, so you know what to check.',
    tags: ['Python', 'Qwen2.5-VL', 'HPC'],
    picture: '#pic-flowchart',
    boxes: [
      { title: 'Built with', rows: { Models: 'Qwen2.5-VL, DeTikZify, Flowmind2Digital', Code: 'Python', 'Runs on': 'Edinburgh Napier’s HPC cluster, with a laptop for the rest' } },
      { title: 'Where it is', text: 'Four models run on one shared dataset. I’m building the merge step.' },
    ],
    more: '#more-flowchart',
    search: 'python ai machine learning ml computer vision models qwen detikzify hpc research honours dissertation linux',
  },
  {
    id: 'margin',
    name: 'Margin',
    kind: 'Personal project, in development',
    summary: 'A study app that keeps tasks, a focus timer, notes, PDFs and LaTeX in one window.',
    about: 'A whole degree in one window: tasks, a focus timer, notes, PDFs, LaTeX and a library.',
    tags: ['TypeScript', 'React', 'Electron'],
    picture: '#pic-margin',
    boxes: [
      { title: 'Built with', rows: { Desktop: 'Electron, React, SQLite with full-text search', Server: 'TypeScript, Fastify, PostgreSQL with row-level security, Docker', Phone: 'Expo, for Android' } },
      { title: 'How it works', text: 'Everything is saved on your own machine first. An optional sync server connects your devices or lets you share a workspace.' },
    ],
    more: '#more-margin',
    search: 'react electron typescript javascript node node.js fastify sql postgresql sqlite docker expo android mobile full-stack fullstack frontend backend database web latex security',
  },
];
