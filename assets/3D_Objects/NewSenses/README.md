# New Senses | OJO Studio

## Pintura no Substance 3D Painter

Abra o FBX da peça ou do pódio em Painter/. Use um projeto por FBX, normal OpenGL (+Y), UVs originais e um conjunto por material. Os sensores têm geometria própria para o movimento de pressão.

| Posição vista pelo jogador | Conceito | Peça | Pódio | Disco superior |
| --- | --- | --- | --- | --- |
| Esquerda | Espaço | Tesseract.fbx | Podium_Space.fbx | Sensor_Space |
| Centro | Vida | Leaf.fbx | Podium_Life.fbx | Sensor_Life |
| Direita | Tempo | Moebius.fbx | Podium_Time.fbx | Sensor_Time |

Para desenhar uma pista na lateral, selecione o material Podium_*. Para o topo móvel, use Sensor_*. Cada disco está no FBX do respectivo pódio. As peças começam em posições sorteadas.

## Exportação para o site

Cada material tem sua própria pasta em Textures/. Exporte PNG de 8 bits. Comece com 1024 × 1024 e use 2048 apenas se os detalhes exigirem. Preserve os nomes e as maiúsculas. Em um preset personalizado do Painter, use os seguintes caminhos relativos à pasta Textures/.

- `$textureSet/$textureSet_BaseColor.png` em sRGB
- `$textureSet/$textureSet_Normal.png` em OpenGL, linear
- `$textureSet/$textureSet_ORM.png` linear, com oclusão ambiente no vermelho, rugosidade no verde e metalicidade no azul

Exemplo para a base central: `Textures/Podium_Life/Podium_Life_BaseColor.png`.

Os mapas iniciais são cores e valores uniformes. Um grafismo sobre ouro pode exigir menor metalicidade e maior rugosidade na área pintada para manter a leitura sob os reflexos. O jogo acrescenta luz aos sensores e às peças durante a interação.

O site usa NewSenses.glb e os mapas externos. Substituir só os PNGs basta para mudar a pintura. Painter/NewSenses.blend é o original editável. Os FBXs e o arquivo Blender não são carregados pelo site. Alterações de geometria ou UV exigem nova exportação do GLB com os mesmos nomes, origens e escalas.
