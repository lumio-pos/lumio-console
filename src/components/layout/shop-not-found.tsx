import { ArrowLeftIcon } from "@phosphor-icons/react";
import {
  defineMessage,
  defineMessages,
  FormattedMessage,
  useIntl,
} from "react-intl";
import emptySearch from "../../assets/empty-search.svg";
import { ButtonLink } from "../ui/button/button-link.tsx";
import { Page } from "./page.tsx";
import { StateCard } from "./state-card.tsx";

const documentTitleMessage = defineMessage({
  id: "app.shopNotFound.documentTitle",
  defaultMessage: "Toko ini tidak ditemukan · Lumio Console",
});
const messages = defineMessages({
  back: { id: "app.shopNotFound.back", defaultMessage: "Toko" },
  title: {
    id: "app.shopNotFound.title",
    defaultMessage: "Toko ini tidak ditemukan",
  },
  description: {
    id: "app.shopNotFound.description",
    defaultMessage: "Alamatnya salah, atau data tokonya sudah dihapus.",
  },
  list: { id: "app.shopNotFound.list", defaultMessage: "Ke daftar toko" },
});

export function BackToShops() {
  return (
    <ButtonLink
      to="/shops"
      variant="ghost"
      size="small"
      icon={<ArrowLeftIcon />}
    >
      <FormattedMessage {...messages.back} />
    </ButtonLink>
  );
}

/** In place of every page about a shop that the API does not have. */
export function ShopNotFound() {
  const intl = useIntl();
  return (
    <Page documentTitle={intl.formatMessage(documentTitleMessage)}>
      <div>
        <BackToShops />
      </div>
      <StateCard
        illustration={emptySearch}
        title={intl.formatMessage(messages.title)}
        action={
          <ButtonLink to="/shops">
            <FormattedMessage {...messages.list} />
          </ButtonLink>
        }
      >
        <FormattedMessage {...messages.description} />
      </StateCard>
    </Page>
  );
}
