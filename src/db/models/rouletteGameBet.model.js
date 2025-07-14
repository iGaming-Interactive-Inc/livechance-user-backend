import { DEFAULT_GAME_ID } from '../../libs/constants'

export default (sequelize, DataTypes) => {
  const RouletteGameBet = sequelize.define('RouletteGameBet', {
    id: {
      autoIncrement: true,
      type: DataTypes.BIGINT,
      allowNull: false,
      primaryKey: true
    },
    userId: {
      allowNull: false,
      type: DataTypes.BIGINT
    },
    betDetails: {
      type: DataTypes.ARRAY(DataTypes.JSON),
      allowNull: true
    },
    betAmount: {
      allowNull: false,
      type: DataTypes.DECIMAL(20, 8)
    },
    winningNumber: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    winningAmount: {
      allowNull: true,
      type: DataTypes.DECIMAL
    },
    result: {
      allowNull: true,
      type: DataTypes.STRING
    },
    currencyId: {
      allowNull: false,
      type: DataTypes.BIGINT
    },
    currentGameSettings: {
      allowNull: false,
      type: DataTypes.STRING
    },
    clientSeed: {
      type: DataTypes.STRING,
      allowNull: false
    },
    serverSeed: {
      type: DataTypes.STRING,
      allowNull: false
    },
    gameId: {
      allowNull: true,
      type: DataTypes.BIGINT
    }
  }, {
    sequelize,
    underscored: true,
    tableName: 'roulette_game_bets',
    timestamps: true,
    schema: 'public',
    indexes: [
      {
        name: 'roulette_game_bets_pkey',
        unique: true,
        fields: [
          { name: 'id' }
        ]
      },
      {
        name: 'index_roulette_game_bets_on_result',
        fields: [
          { name: 'result' }
        ]
      }
    ]
  })

  RouletteGameBet.associate = function (models) {
    RouletteGameBet.belongsTo(models.User, { as: 'user', foreignKey: 'userId' })
    RouletteGameBet.belongsTo(models.Currency, { as: 'currency', foreignKey: 'currencyId' })
    RouletteGameBet.belongsTo(models.Game, { as: 'game', foreignKey: 'gameId' })
    RouletteGameBet.hasMany(models.Transaction, { foreignKey: 'betId', constraints: false, scope: { gameId: DEFAULT_GAME_ID.ROULETTE } })
  }

  return RouletteGameBet
}
