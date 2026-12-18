-- Shortcodes {{< quiz cap05 >}} y {{< evaluacion cap05 >}}
-- Lee quiz/cap05.yml, convierte los textos (que admiten markdown: *cursiva*,
-- **negrita**, `µV`, etc.) a HTML y deja el cuestionario incrustado en la
-- página como JSON. assets/curso.js lo dibuja en el navegador.

local function html_de(v)
  local t = pandoc.utils.type(v)
  local blocks
  if t == 'Inlines' then
    blocks = { pandoc.Plain(v) }
  elseif t == 'Blocks' then
    blocks = v
    -- un solo párrafo: sin <p> envolvente
    if #blocks == 1 and (blocks[1].t == 'Para' or blocks[1].t == 'Plain') then
      blocks = { pandoc.Plain(blocks[1].content) }
    end
  else
    return tostring(v)
  end
  local h = pandoc.write(pandoc.Pandoc(blocks), 'html', { wrap_text = 'none' })
  return (h:gsub('%s+$', ''))
end

local ARR = {}

local function a_lua(v)
  local t = pandoc.utils.type(v)
  if t == 'boolean' or t == 'number' then return v end
  if t == 'string' then return v end
  if t == 'Inlines' or t == 'Blocks' then return html_de(v) end
  if t == 'List' then
    local r = setmetatable({}, ARR)
    for i, x in ipairs(v) do r[i] = a_lua(x) end
    return r
  end
  if t == 'table' or t == 'Meta' then
    local r = {}
    for k, x in pairs(v) do r[k] = a_lua(x) end
    return r
  end
  return pandoc.utils.stringify(v)
end

local function json(v)
  local tv = type(v)
  if tv == 'boolean' then return v and 'true' or 'false' end
  if tv == 'number' then return tostring(v) end
  if tv == 'string' then
    local s = v:gsub('[%z\1-\31"\\]', function(c)
      local m = { ['"'] = '\\"', ['\\'] = '\\\\', ['\n'] = '\\n', ['\r'] = '\\r', ['\t'] = '\\t' }
      return m[c] or string.format('\\u%04x', c:byte())
    end)
    -- evita cerrar la etiqueta <script> por accidente
    s = s:gsub('</', '<\\/')
    return '"' .. s .. '"'
  end
  if tv == 'table' then
    local partes = {}
    if getmetatable(v) == ARR then
      for _, x in ipairs(v) do partes[#partes + 1] = json(x) end
      return '[' .. table.concat(partes, ',') .. ']'
    end
    local claves = {}
    for k in pairs(v) do claves[#claves + 1] = k end
    table.sort(claves)
    for _, k in ipairs(claves) do partes[#partes + 1] = json(tostring(k)) .. ':' .. json(v[k]) end
    return '{' .. table.concat(partes, ',') .. '}'
  end
  return 'null'
end

local function incrustar(carpeta, clase, args)
  local nombre = pandoc.utils.stringify(args[1])
  local ruta = quarto.utils.resolve_path('../' .. carpeta .. '/' .. nombre .. '.yml')
  local f = io.open(ruta, 'r')
  if not f then
    quarto.log.error(clase .. ': no encuentro ' .. ruta)
    return pandoc.RawBlock('html', '<div class="callout callout-warning">Cuestionario no encontrado: ' .. nombre .. '</div>')
  end
  local texto = f:read('a'); f:close()
  local doc = pandoc.read('---\n' .. texto .. '\n---\n', 'markdown')
  local datos = a_lua(doc.meta)
  local html = '<div class="' .. clase .. '" data-quiz="' .. nombre .. '">'
    .. '<script type="application/json">' .. json(datos) .. '</script>'
    .. '<noscript>Este cuestionario necesita JavaScript.</noscript></div>'
  return pandoc.RawBlock('html', html)
end

return {
  -- {{< quiz cap05 >}}: autoevaluación fija del capítulo (quiz/cap05.yml)
  ['quiz'] = function(args) return incrustar('quiz', 'quiz', args) end,
  -- {{< evaluacion cap05 >}}: evaluación con preguntas al azar y tiempo límite (evaluacion/cap05.yml)
  ['evaluacion'] = function(args) return incrustar('evaluacion', 'evaluacion', args) end
}
