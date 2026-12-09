import { defineField, defineType } from "sanity";

export default defineType({
  name: "projeto",
  title: "Projeto",
  type: "document",

  fields: [
    defineField({
      name: "titulo",
      title: "Título",
      type: "string",
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: "tituloSeo",
      title: "Título SEO (opcional)",
      type: "string",
      description:
        "Opcional. Se preencher, é o título que aparece no separador do browser e nos resultados da Google, no lugar do título do projeto. Se deixar vazio, usa-se o título do projeto. O site acrescenta « | Evaplace» sozinho: não o escreva aqui. A Google mostra cerca de 60 caracteres (contando o « | Evaplace»); o site não corta nada, por isso o ideal é escrever até 49. Não muda o título que se vê na página nem o texto de partilha nas redes.",
    }),
    defineField({
      name: "slug",
      title: "Slug (link)",
      type: "slug",
      options: { source: "titulo", maxLength: 96 },
      validation: (Rule) => Rule.required(),
    }),
    defineField({ name: "descricao", title: "Descrição", type: "text", rows: 4 }),
    defineField({ name: "localizacao", title: "Localização", type: "string" }),
    defineField({ name: "sistema", title: "Sistema construtivo", type: "string" }),
    defineField({ name: "area", title: "Área (ex: 138 m²)", type: "string" }),
    defineField({ name: "ano", title: "Ano", type: "string" }),
    defineField({ name: "finalidade", title: "Finalidade", type: "string" }),
    defineField({
      name: "thumbnail",
      title: "Imagem de capa (URL)",
      type: "string",
    }),
    defineField({
      name: "imagens",
      title: "Galeria (lista de URLs)",
      type: "array",
      of: [{ type: "string" }],
    }),
    defineField({ name: "ordem", title: "Ordem na listagem", type: "number" }),
  ],

  preview: {
    select: { title: "titulo", subtitle: "localizacao", media: "thumbnail" },
  },
});
