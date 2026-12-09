import { defineField, defineType } from "sanity";

export default defineType({
  name: "post",
  title: "Post",
  type: "document",

  fields: [
    defineField({
      name: "title",
      title: "Título",
      type: "string",
      validation: (Rule) => Rule.required(),
    }),

    defineField({
      name: "tituloSeo",
      title: "Título SEO (opcional)",
      type: "string",
      description:
        "Opcional. Se preencher, é o título que aparece no separador do browser e nos resultados da Google, no lugar do título do artigo. Se deixar vazio, usa-se o título do artigo. O site acrescenta « | Evaplace» sozinho: não o escreva aqui. A Google mostra cerca de 60 caracteres (contando o « | Evaplace»); o site não corta nada, por isso o ideal é escrever até 49. Não muda o título que se vê na página nem o texto de partilha nas redes.",
    }),
    defineField({
      name: "slug",
      title: "Slug",
      type: "slug",
      options: {
        source: "title",
        maxLength: 96,
      },
      validation: (Rule) => Rule.required(),
    }),

    // 🖼️ IMAGEM DO BLOG (NOVA)
    defineField({
      name: "mainImage",
      title: "Imagem do Post",
      type: "image",
      options: {
        hotspot: true, // permite focar a imagem
      },
      validation: (Rule) => Rule.required(),
    }),

    defineField({
      name: "excerpt",
      title: "Resumo",
      type: "text",
      rows: 3,
      description: "Pequeno resumo usado na listagem do blog",
    }),

    defineField({
      name: "publishedAt",
      title: "Publicado em",
      type: "datetime",
      initialValue: () => new Date().toISOString(),
    }),
defineField({
  name: "content",
  title: "Conteúdo",
  type: "array",
  of: [
    { type: "block" }, // texto normal
    {
      type: "image",   // imagens dentro do artigo
      options: {
        hotspot: true,
      },
    },
  ],
  validation: (Rule) => Rule.required(),
}),
  ],

  preview: {
    select: {
      title: "title",
      media: "mainImage",
      subtitle: "publishedAt",
    },
    prepare({ title, media, subtitle }) {
      return {
        title,
        media,
        subtitle: subtitle
          ? new Date(subtitle).toLocaleDateString("pt-PT")
          : "Sem data",
      };
    },
  },
});
