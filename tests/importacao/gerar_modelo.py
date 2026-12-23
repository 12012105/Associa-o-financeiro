# Gera public/modelos/modelo-importacao.xlsx. Se mudar um título aqui, mude também src/lib/planilha.ts.
from datetime import date
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.worksheet.datavalidation import DataValidation

COLS = [("Terreno *", 14, "@"), ("Descrição", 24, "@"), ("Proprietário", 30, "@"), ("Telefone", 18, "@"), ("E-mail", 30, "@"),
        ("Proprietário desde", 19, "dd/mm/yyyy"), ("Contribuinte", 14, "@"), ("Contribuinte desde", 19, "mm/yyyy"),
        ("Tem hidrômetro", 16, "@"), ("Nº do hidrômetro", 18, "@"), ("Tem medidor de energia", 22, "@"), ("Nº do medidor de energia", 23, "@")]
F = lambda **k: Font(name="Arial", size=11, **k)
fina = Side(style="thin", color="D9D9D9"); borda = Border(left=fina, right=fina, top=fina, bottom=fina)
wb = Workbook()

def cabecalho(ws):
    for i, (t, w, _) in enumerate(COLS, 1):
        c = ws.cell(1, i, t); c.font = F(bold=True, color="FFFFFF"); c.fill = PatternFill("solid", fgColor="0F5C66")
        c.alignment = Alignment(wrap_text=True, vertical="center", horizontal="center"); c.border = borda
        ws.column_dimensions[c.column_letter].width = w
    ws.row_dimensions[1].height = 34; ws.freeze_panes = "B2"

ws = wb.active; ws.title = "Cadastro"; cabecalho(ws)
for r in range(2, 502):
    for i, (_, _, fmt) in enumerate(COLS, 1):
        c = ws.cell(r, i); c.number_format = fmt; c.font = F(); c.border = borda
        if r <= 501: c.fill = PatternFill("solid", fgColor="FFFFF2")
sn = DataValidation(type="list", formula1='"Sim,Não"', allow_blank=True, showErrorMessage=True, errorTitle="Use Sim ou Não", error="Escolha Sim ou Não.")
ws.add_data_validation(sn)
for col in "GIK": sn.add(f"{col}2:{col}501")
dt = DataValidation(type="date", operator="between", formula1="DATE(1950,1,1)", formula2="DATE(2100,12,31)", allow_blank=True, showErrorMessage=True, errorTitle="Data inválida", error="Digite a data como dia/mês/ano.")
ws.add_data_validation(dt); dt.add("F2:F501"); dt.add("H2:H501")

ex = wb.create_sheet("Exemplo"); cabecalho(ex)
linhas = [["12", "Esquina", "Ana Exemplo da Silva", "(11) 90000-0001", "ana@exemplo.invalid", date(2020, 5, 10), "Sim", date(2027, 2, 1), "Sim", "H-1001", "Sim", "E-2001"],
          ["12", None, "Bruno Exemplo Souza", "(11) 90000-0002", None, date(2021, 1, 1)] + [None] * 6,
          ["13", None, "Ana Exemplo da Silva", None, None, date(2022, 2, 2), "Não", None, "Não", None, "Não", None],
          ["14", "Sem dono identificado"] + [None] * 10]
for r, ln in enumerate(linhas, 2):
    for i, v in enumerate(ln, 1):
        c = ex.cell(r, i, v); c.number_format = COLS[i - 1][2]; c.font = F(color="0000FF"); c.border = borda
for r, t in enumerate(["Linhas 2 e 3: o terreno 12 tem dois proprietários. Na segunda linha, repita só o código e preencha a pessoa.",
                       "Linha 4: a mesma pessoa em outro terreno. Escreva o nome igual; telefone e e-mail podem ficar vazios.",
                       "Linha 5: terreno sem proprietário. É cadastrado, mas não tem cobrança."], 7):
    ex.cell(r, 1, t).font = F(italic=True, color="595959")

ins = wb.create_sheet("Instruções"); ins.column_dimensions["A"].width = 26; ins.column_dimensions["B"].width = 95
txt = [("Como preencher", None), ("Onde escrever", "Só na aba Cadastro, nas linhas amarelas. Não mude os títulos. As abas Exemplo e Instruções não são importadas."),
       ("Não coloque CPF", "O CPF é informado pelo próprio proprietário no cadastro do portal."),
       ("Terreno *", "Obrigatório. O mesmo número usado pela associação. Terreno que já existe no sistema não é alterado: aparece como erro."),
       ("Descrição", "Opcional."), ("Proprietário", "Nome completo. Vazio = terreno sem proprietário."),
       ("Telefone e E-mail", "Opcionais. Telefone com DDD."), ("Proprietário desde", "Dia/mês/ano. Se não souber, deixe vazio: fica como não informada."),
       ("Contribuinte", "Sim = paga a mensalidade. Vazio ou Não = não paga."),
       ("Contribuinte desde", "Mês da primeira mensalidade. Se ficar vazio, o terreno entra sem mensalidade até o mês ser informado. Precisa ser depois do último mês fechado no sistema."),
       ("Tem hidrômetro / medidor", "Sim ou Não, separados para água e energia. O número do medidor é opcional."),
       ("Mais de um proprietário", "Use uma linha para cada pessoa, repetindo o código do terreno (veja a aba Exemplo)."),
       ("Limite", "500 linhas por arquivo.")]
for r, (a, b) in enumerate(txt, 1):
    ins.cell(r, 1, a).font = F(bold=True); c = ins.cell(r, 2, b); c.font = F(); c.alignment = Alignment(wrap_text=True, vertical="top"); ins.cell(r, 1).alignment = Alignment(vertical="top", wrap_text=True)
for s in wb: s.sheet_view.zoomScale = 110
for s in (ws, ex): s.page_setup.orientation = "landscape"; s.page_setup.fitToWidth = 1; s.page_setup.fitToHeight = 0; s.sheet_properties.pageSetUpPr.fitToPage = True
wb.save("public/modelos/modelo-importacao.xlsx")
