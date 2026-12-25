# Simulação 3D do Peugeot 2008

Simulação interativa em three.js de um Peugeot 2008 Griffe 2019 (1.6 16V EC5, câmbio automático AT6): motor, câmbio, arrefecimento, escape, suspensão, freios, direção, combustível, ar-condicionado e elétrica.

## Abrir

Os módulos precisam de um servidor local e de internet (o three.js vem do jsDelivr):

    python3 -m http.server 8000

Depois abra http://localhost:8000.

## Arquivos

- `index.html`, `app.js`: página, simulação e painéis
- `motor.js`, `cambio.js`, `carro.js`: peças em 3D
- `corpo.js`: malhas da carroceria e das rodas, gerado pelo Blender (não editar à mão)
- `blender/`: scripts que geram o `corpo.js`
- `testes/`: capturas e verificações com Playwright

## Gerar a carroceria de novo

Requer Python 3.13 com `bpy`, `numpy`, `scipy` e `pillow`:

    cd blender/carroceria
    python carro3d.py
    python monta.py

As fotos usadas nas medições não estão no repositório. Só `rend.py` (comparação com as fotos), `grid.py` e a execução direta de `fit.py` precisam delas.

## Testes

    cd testes
    npm install --no-save three@0.170.0 playwright
    node c.js inter

A carroceria foi modelada a partir de fotos e das cotas da ficha técnica. Não é o modelo 3D da fábrica. A posição das peças internas é esquemática.
