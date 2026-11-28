export function localidadeAmbiental(query = {}) {
  if (Object.keys(query).length) throw Object.assign(Error("Consulta ambiental restrita a Brasília"), {status:400});
  return {cidade:"Brasília - DF",latitude:-15.7939,longitude:-47.8828};
}
