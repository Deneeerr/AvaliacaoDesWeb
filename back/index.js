import express from 'express';
import db from './repository/index.js';
import cors from 'cors';
 
const app = express();
const port = 3000;
app.use(express.json())
app.use(cors())

// Calcula o saldo somando entradas e descontando saídas em ordem.
function calcularSaldo(movimentacoes) {
    let saldo = 0

    for (const movimentacao of movimentacoes) {
        saldo = movimentacao.tipo_movimentacao === 'E'
            ? saldo + Number(movimentacao.quantidade)
            : saldo - Number(movimentacao.quantidade)

        if (saldo < 0) {
            return null
        }
    }

    return saldo
}

// Gera o próximo identificador disponível para uma nova movimentação.
function proximoIdMovimentacao(movimentacoes) {
    return movimentacoes.reduce((maiorId, movimentacao) =>
        Math.max(maiorId, Number(movimentacao.id) || 0),
    0) + 1
}

// Normaliza produtos antigos para que todas as movimentações tenham identificador.
function garantirIdsMovimentacoes(produto) {
    if (!produto.movimentacoes) {
        produto.movimentacoes = [{
            id: 1,
            tipo_movimentacao: produto.tipo_movimentacao,
            quantidade: Number(produto.quantidade),
            responsavel: produto.responsavel
        }]
    }

    produto.movimentacoes.forEach((movimentacao, indice) => {
        if (movimentacao.id === undefined) {
            movimentacao.id = indice + 1
        }
    })
}
 
// CREATE: cadastra um novo produto e registra sua primeira entrada no estoque.
app.post('/api/v1/produto', (req, res) => {
    const { id, nome, quantidade, responsavel } = req.body
    const tipo_movimentacao = req.body.tipo_movimentacao?.trim().toUpperCase()

    if (!id || !nome || !tipo_movimentacao || !quantidade || !responsavel) {
        return res.status(400).send({ message: "Preencha todos os dados do produto." })
    }

    if (!['E', 'S'].includes(tipo_movimentacao)) {
        return res.status(400).send({
            message: 'Use E para entrada ou S para saída.'
        })
    }

    if (!Number.isInteger(Number(quantidade)) || Number(quantidade) <= 0) {
        return res.status(400).send({
            message: 'A quantidade deve ser um número inteiro maior que zero.'
        })
    }

    const quantidadeMovimentada = Number(quantidade)
    const produtoExistente = db.find(produto => String(produto.id) === String(id))

    if (produtoExistente) {
        return res.status(409).send({
            message: 'Já existe um produto com este ID. Use Alterar para registrar uma movimentação.'
        })
    }

    if (tipo_movimentacao === 'S') {
        return res.status(400).send({
            message: 'Não é possível retirar itens de um estoque zerado.'
        })
    }

    db.push({
        id,
        nome,
        tipo_movimentacao,
        quantidade: quantidadeMovimentada,
        responsavel,
        saldo: quantidadeMovimentada,
        movimentacoes: [{
            id: 1,
            tipo_movimentacao,
            quantidade: quantidadeMovimentada,
            responsavel
        }]
    })
    res.status(201).send({
        message: 'Produto cadastrado com sucesso!',
        saldo: quantidadeMovimentada
    })
});
 
// READ: consulta um produto específico e devolve seus dados atualizados.
app.get('/api/v1/produto/:id', (req, res) => {
  const { id } = req.params;
  const produto = db.find(p => p.id == id);
 
  if (!produto) {
    return res.send({ message: 'Produto não encontrado.' });
  }
 
  garantirIdsMovimentacoes(produto)
  produto.saldo = produto.movimentacoes.reduce((saldo, movimentacao) =>
      movimentacao.tipo_movimentacao === 'E'
          ? saldo + movimentacao.quantidade
          : saldo - movimentacao.quantidade,
  0)

  res.send(produto);
});

app.get('/api/v1/produtos', (req, res) => {
  // READ: recalcula e retorna o saldo atual de todos os produtos cadastrados.
  db.forEach(produto => {
      garantirIdsMovimentacoes(produto)
      produto.saldo = produto.movimentacoes.reduce((saldo, movimentacao) =>
          movimentacao.tipo_movimentacao === 'E'
              ? saldo + movimentacao.quantidade
              : saldo - movimentacao.quantidade,
      0)
  })
  res.send({produtos: db});
  }
 );

// UPDATE: altera os dados do produto ou adiciona uma nova movimentação ao histórico.
app.put('/api/v1/produto/:id', (req, res) => {
    const { id } = req.params;
    const produto = db.find(p => p.id == id);
    const {nome, quantidade, responsavel } = req.body;
    const tipo_movimentacao = req.body.tipo_movimentacao?.trim().toUpperCase()

    if (!produto) {
        return res.status(404).send({ message: 'Produto não encontrado.' });
    }
   
    if (!nome && !tipo_movimentacao && !quantidade && !responsavel) {
        return res.status(400).send({ message: 'Insira algum dado para modificar!'});
    }

    if (tipo_movimentacao && !['E', 'S'].includes(tipo_movimentacao)) {
        return res.status(400).send({
            message: 'Use E para entrada ou S para saída.'
        })
    }

    if (!produto.movimentacoes) {
        garantirIdsMovimentacoes(produto)
    }

    const novaQuantidade = quantidade === undefined
        ? Number(produto.quantidade)
        : Number(quantidade)
    const novoTipo = tipo_movimentacao || produto.tipo_movimentacao

    if (!Number.isInteger(novaQuantidade) || novaQuantidade <= 0) {
        return res.status(400).send({
            message: 'A quantidade deve ser um número inteiro maior que zero.'
        })
    }
 
    if (tipo_movimentacao || quantidade !== undefined) {
        const movimentacoesAtualizadas = [
            ...produto.movimentacoes,
            {
                id: proximoIdMovimentacao(produto.movimentacoes),
                tipo_movimentacao: novoTipo,
                quantidade: novaQuantidade,
                responsavel: responsavel || produto.responsavel
            }
        ]

        const novoSaldo = calcularSaldo(movimentacoesAtualizadas)

        if (novoSaldo === null) {
            return res.status(400).send({
                message: 'Saldo insuficiente. Não é possível retirar uma quantidade maior que a disponível.'
            })
        }

        produto.movimentacoes = movimentacoesAtualizadas
        produto.tipo_movimentacao = novoTipo
        produto.quantidade = novaQuantidade
        produto.saldo = novoSaldo
    } else {
        produto.saldo = produto.movimentacoes.reduce((saldo, movimentacao) =>
            movimentacao.tipo_movimentacao === 'E'
                ? saldo + movimentacao.quantidade
                : saldo - movimentacao.quantidade,
        0)
    }

    if (nome) produto.nome = nome;
    if (responsavel) produto.responsavel = responsavel;
    if (responsavel && produto.movimentacoes.length) {
        produto.movimentacoes[produto.movimentacoes.length - 1].responsavel = responsavel
    }
 
    res.send({
        message: 'Produto alterado',
        saldo: produto.saldo
    });
});
 
// DELETE: remove completamente o produto identificado pelo ID.
app.delete('/api/v1/produto/:id', (req, res) => {
    const { id } = req.params;
    const index = db.findIndex(p => p.id == id);
 
    if (index === -1) {
        return res.status(404).send({ message: 'Produto não encontrado.' });
    }
 
    db.splice(index, 1);
 
    res.send({ message: 'Produto deletado com sucesso!' });
});

// UPDATE: substitui uma movimentação existente e recalcula todo o estoque.
app.put('/api/v1/produto/:id/movimentacao/:movimentacaoId', (req, res) => {
    const { id, movimentacaoId } = req.params
    const produto = db.find(item => String(item.id) === String(id))

    if (!produto) {
        return res.status(404).send({ message: 'Produto não encontrado.' })
    }

    garantirIdsMovimentacoes(produto)

    const indice = produto.movimentacoes.findIndex(movimentacao =>
        String(movimentacao.id) === String(movimentacaoId)
    )

    if (indice === -1) {
        return res.status(404).send({ message: 'Movimentação não encontrada.' })
    }

    const tipo_movimentacao = req.body.tipo_movimentacao?.trim().toUpperCase()
    const quantidade = req.body.quantidade === undefined
        ? produto.movimentacoes[indice].quantidade
        : Number(req.body.quantidade)
    const responsavel = req.body.responsavel ?? produto.movimentacoes[indice].responsavel

    if (tipo_movimentacao && !['E', 'S'].includes(tipo_movimentacao)) {
        return res.status(400).send({
            message: 'Use E para entrada ou S para saída.'
        })
    }

    if (!Number.isInteger(quantidade) || quantidade <= 0) {
        return res.status(400).send({
            message: 'A quantidade deve ser um número inteiro maior que zero.'
        })
    }

    const movimentacoesAtualizadas = produto.movimentacoes.map((movimentacao, posicao) =>
        posicao === indice
            ? {
                ...movimentacao,
                tipo_movimentacao: tipo_movimentacao || movimentacao.tipo_movimentacao,
                quantidade,
                responsavel
            }
            : movimentacao
    )

    const novoSaldo = calcularSaldo(movimentacoesAtualizadas)
    if (novoSaldo === null) {
        return res.status(400).send({
            message: 'Movimentação inválida. O estoque não pode ficar negativo.'
        })
    }

    produto.movimentacoes = movimentacoesAtualizadas
    produto.tipo_movimentacao = movimentacoesAtualizadas.at(-1).tipo_movimentacao
    produto.quantidade = movimentacoesAtualizadas.at(-1).quantidade
    produto.responsavel = movimentacoesAtualizadas.at(-1).responsavel
    produto.saldo = novoSaldo

    res.send({
        message: 'Movimentação alterada',
        saldo: novoSaldo
    })
});

// DELETE: remove uma movimentação e recalcula o saldo com base no histórico restante.
app.delete('/api/v1/produto/:id/movimentacao/:movimentacaoId', (req, res) => {
    const { id, movimentacaoId } = req.params
    const produto = db.find(item => String(item.id) === String(id))

    if (!produto) {
        return res.status(404).send({ message: 'Produto não encontrado.' })
    }

    garantirIdsMovimentacoes(produto)

    const movimentacoesAtualizadas = produto.movimentacoes.filter(movimentacao =>
        String(movimentacao.id) !== String(movimentacaoId)
    )

    if (movimentacoesAtualizadas.length === produto.movimentacoes.length) {
        return res.status(404).send({ message: 'Movimentação não encontrada.' })
    }

    const novoSaldo = calcularSaldo(movimentacoesAtualizadas)
    if (novoSaldo === null) {
        return res.status(400).send({
            message: 'Não foi possível excluir esta movimentação sem deixar o estoque negativo.'
        })
    }

    produto.movimentacoes = movimentacoesAtualizadas
    produto.saldo = novoSaldo

    if (movimentacoesAtualizadas.length) {
        const ultima = movimentacoesAtualizadas.at(-1)
        produto.tipo_movimentacao = ultima.tipo_movimentacao
        produto.quantidade = ultima.quantidade
        produto.responsavel = ultima.responsavel
    } else {
        produto.tipo_movimentacao = undefined
        produto.quantidade = 0
        produto.responsavel = undefined
    }

    res.send({
        message: 'Movimentação excluída',
        saldo: novoSaldo
    })
});
 
 
app.listen(port, () => {
console.log(`Servidor rodando em http://localhost:${port}`);
});